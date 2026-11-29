/* FOOTBALL MANAGER 2026/27 – UPDATE 2 (upgrade2.js)
   Bezpečnejšia verzia:
   - Prihlásenie pri každom otvorení + registrácia (unikátne meno, heslo bez obmedzení)
   - 3 ukladacie sloty (Save 1–3) na účet: uložiť, načítať, vymazať
   - Alternatívne pozície, potenciál (POT), asistencie (AST), priemerné hodnotenie (AVG)
   - Predaj / prestupová listina / hosťovanie + Správy (ponuky: odsúhlasiť / neodsúhlasiť) + návrat do hry
*/
(function () {
  'use strict';

  const USERS_KEY = 'fm26_u2_users_v1';
  const SAVES_KEY = 'fm26_u2_saves_v1';

  let currentUser = null; // pri každom načítaní stránky sa vyžaduje prihlásenie
  let activeView = null;  // 'sale' | 'inbox' | 'saves' | null

  function esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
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
    const map = loadJson(USERS_KEY, {});
    return map && typeof map === 'object' ? map : {};
  }

  function setUsersMap(map) {
    saveJson(USERS_KEY, map);
  }

  function getSavesMap() {
    const map = loadJson(SAVES_KEY, {});
    return map && typeof map === 'object' ? map : {};
  }

  function setSavesMap(map) {
    saveJson(SAVES_KEY, map);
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

  function hydrateState() {
    if (typeof state === 'undefined' || !state) return;
    if (Array.isArray(state.players)) state.players.forEach(hydratePlayer);
    if (!Array.isArray(state.inboxOffers)) state.inboxOffers = [];
    if (!Number.isFinite(Number(state.lastOfferRound))) state.lastOfferRound = -1;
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

  // Serializácia aktuálneho stavu kariéry do ukladacieho slotu
  function buildSaveSnapshot() {
    if (typeof state === 'undefined' || !state) return null;
    hydrateState();
    return {
      savedAt: new Date().toLocaleString('sk-SK'),
      club: state.club || 'Klub',
      coach: state.coach || '',
      budget: getBudget(),
      formation: state.formation || '4-3-3',
      lineup: Array.isArray(state.lineup) ? state.lineup.slice() : [],
      squadOrder: Array.isArray(state.squadOrder) ? state.squadOrder.slice() : [],
      inboxOffers: Array.isArray(state.inboxOffers) ? state.inboxOffers.slice() : [],
      lastOfferRound: Number(state.lastOfferRound) || -1,
      players: Array.isArray(state.players) ? state.players.map(p => ({ ...p })) : []
    };
  }

  function applySaveSnapshot(snap) {
    if (!snap || typeof state === 'undefined' || !state) return false;
    if (snap.club) state.club = snap.club;
    if (snap.coach !== undefined) state.coach = snap.coach;
    if (snap.formation) state.formation = snap.formation;
    if (Array.isArray(snap.lineup)) state.lineup = snap.lineup.slice();
    if (Array.isArray(snap.squadOrder)) state.squadOrder = snap.squadOrder.slice();
    if (Array.isArray(snap.inboxOffers)) state.inboxOffers = snap.inboxOffers.slice();
    if (snap.lastOfferRound !== undefined) state.lastOfferRound = Number(snap.lastOfferRound);
    if (Array.isArray(snap.players)) {
      state.players = snap.players.map(p => hydratePlayer({ ...p }));
    }
    setBudget(snap.budget ?? getBudget());

    if (typeof window.renderAll === 'function') {
      try { window.renderAll(); } catch (e) {}
    } else {
      if (typeof window.renderTeam === 'function') try { window.renderTeam(); } catch (e) {}
      if (typeof window.renderSquad === 'function') try { window.renderSquad(); } catch (e) {}
    }
    return true;
  }

  window.u2SaveSlot = function (slotIdx) {
    if (!currentUser) return;
    const savesMap = getSavesMap();
    const userKey = normKey(currentUser);
    if (!savesMap[userKey]) savesMap[userKey] = [null, null, null];
    const snap = buildSaveSnapshot();
    if (!snap) return;
    savesMap[userKey][slotIdx] = snap;
    setSavesMap(savesMap);
    renderPanelContent();
  };

  window.u2LoadSlot = function (slotIdx) {
    if (!currentUser) return;
    const savesMap = getSavesMap();
    const userKey = normKey(currentUser);
    const snap = savesMap[userKey] && savesMap[userKey][slotIdx];
    if (!snap) return;
    applySaveSnapshot(snap);
    window.u2ClosePanel();
  };

  window.u2DeleteSlot = function (slotIdx) {
    if (!currentUser) return;
    const savesMap = getSavesMap();
    const userKey = normKey(currentUser);
    if (!savesMap[userKey]) return;
    savesMap[userKey][slotIdx] = null;
    setSavesMap(savesMap);
    renderPanelContent();
  };

  function generateOffersIfNeeded() {
    hydrateState();
    if (typeof state === 'undefined' || !state) return;
    const round = Number(state.round ?? state.matchday ?? state.week ?? 0);
    if (state.lastOfferRound === round && state.inboxOffers.length > 0) return;

    const clubs = ['Real Madrid', 'Atlético Madrid', 'Arsenal', 'Borussia Dortmund', 'Inter', 'Milan', 'Napoli', 'Aston Villa', 'Leverkusen', 'Marseille']
      .filter(c => c !== state.club);

    const eligible = getMyPlayers().filter(p => p.transferStatus === 'listed' || p.transferStatus === 'loan');
    if (!eligible.length) {
      state.lastOfferRound = round;
      return;
    }

    const pick = eligible[Math.floor(Math.random() * eligible.length)];
    const exists = state.inboxOffers.some(o => String(o.playerId) === String(pick.id) && o.status === 'pending');
    if (exists) {
      state.lastOfferRound = round;
      return;
    }

    const club = clubs[Math.floor(Math.random() * clubs.length)] || 'FC Porto';
    const basePrice = Number(pick.price) || (typeof window.estimateValue === 'function' ? window.estimateValue(pick) : 5000000);

    if (pick.transferStatus === 'loan') {
      const fee = Math.max(100000, Math.round((basePrice * 0.12) / 50000) * 50000);
      state.inboxOffers.unshift({
        id: 'off_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        type: 'loan',
        playerId: pick.id,
        playerName: pick.name,
        pos: pick.pos,
        ovr: pick.ovr,
        club,
        amount: fee,
        status: 'pending'
      });
    } else {
      const sum = Math.max(200000, Math.round((basePrice * (0.85 + Math.random() * 0.35)) / 100000) * 100000);
      state.inboxOffers.unshift({
        id: 'off_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        type: 'transfer',
        playerId: pick.id,
        playerName: pick.name,
        pos: pick.pos,
        ovr: pick.ovr,
        club,
        amount: sum,
        status: 'pending'
      });
    }

    state.lastOfferRound = round;
  }

  window.u2SetStatus = function (playerId, status) {
    hydrateState();
    const p = state.players.find(x => String(x.id) === String(playerId));
    if (!p) return;
    p.transferStatus = status;
    if (status === 'listed' || status === 'loan') {
      generateOffersIfNeeded();
    }
    renderPanelContent();
  };

  window.u2DecideOffer = function (offerId, accept) {
    hydrateState();
    const offer = state.inboxOffers.find(o => o.id === offerId);
    if (!offer || offer.status !== 'pending') return;

    const player = state.players.find(x => String(x.id) === String(offer.playerId));

    if (accept) {
      offer.status = 'accepted';
      setBudget(getBudget() + (Number(offer.amount) || 0));

      if (offer.type === 'transfer') {
        if (player) {
          player.club = offer.club;
          player.transferStatus = 'none';
        }
        if (Array.isArray(state.lineup)) {
          state.lineup = state.lineup.filter(id => String(id) !== String(offer.playerId));
        }
        if (Array.isArray(state.squadOrder)) {
          state.squadOrder = state.squadOrder.filter(id => String(id) !== String(offer.playerId));
        }
      } else if (offer.type === 'loan') {
        if (player) {
          player.loanedTo = offer.club;
          player.transferStatus = 'loaned_out';
        }
        if (Array.isArray(state.lineup)) {
          state.lineup = state.lineup.filter(id => String(id) !== String(offer.playerId));
        }
      }

      if (typeof window.renderAll === 'function') {
        try { window.renderAll(); } catch (e) {}
      }
    } else {
      offer.status = 'rejected';
    }

    renderPanelContent();
  };

  function setBaseGameHidden(hidden) {
    const panel = document.getElementById('u2-panel');
    const topBar = document.getElementById('u2-topbar');
    document.body.querySelectorAll(':scope > *').forEach(el => {
      if (el === panel || el === topBar || el.id === 'u2-auth-overlay' || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') {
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
    if (typeof window.renderAll === 'function') {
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
          '<p class="u2-hint">Vyber hráčov, ktorých chceš dať na prestupovú listinu alebo na hosťovanie.</p>' +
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
          '<p class="u2-hint">Máš k dispozícii 3 ukladacie sloty. Save môžeš kedykoľvek uložiť, načítať alebo vymazať.</p>' +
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
        '</div>';
    }
  }

  function showAuthOverlay() {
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
        '<p class="u2-auth-sub">Pre vstup do hry sa prihlás alebo sa zaregistruj. Každý používateľ má 3 vlastné savy.</p>' +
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
        users[key] = {
          username: rawUser,
          password: pass
        };
        setUsersMap(users);
        currentUser = rawUser;
        overlay.style.display = 'none';
        hydrateState();
        if (typeof window.renderAll === 'function') {
          try { window.renderAll(); } catch (e) {}
        }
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
        hydrateState();
        if (typeof window.renderAll === 'function') {
          try { window.renderAll(); } catch (e) {}
        }
      }
    });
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

    const panel = document.createElement('div');
    panel.id = 'u2-panel';
    panel.style.display = 'none';
    bar.insertAdjacentElement('afterend', panel);

    // Keď používateľ klikne na pôvodné tlačidlá v hre, zavrieme náš panel
    document.addEventListener('click', ev => {
      const btn = ev.target.closest('button, a, [role="tab"]');
      if (!btn || !activeView) return;
      if (!btn.closest('#u2-topbar') && !btn.closest('#u2-panel') && !btn.closest('#u2-auth-overlay')) {
        window.u2ClosePanel();
      }
    });
  }

  function enhanceSquadDisplay() {
    hydrateState();
    const squadRoot = document.getElementById('tab-squad') || document.getElementById('squad');
    if (!squadRoot) return;

    const myPlayers = getMyPlayers();
    squadRoot.querySelectorAll('table tr, .squad-row, .player-row').forEach((tr, idx) => {
      if (tr.querySelector('th')) return;
      if (tr.dataset.u2SquadReady === '1') return;
      const txt = tr.textContent || '';
      const p = myPlayers.find(pl => pl.name && txt.includes(pl.name)) || myPlayers[idx];
      if (!p) return;

      tr.dataset.u2SquadReady = '1';
      const badge = document.createElement('span');
      badge.className = 'u2-squad-stats';
      badge.textContent =
        'POT ' + p.potential +
        ' • ALT: ' + (p.alt || '—') +
        ' • AST ' + p.assists +
        ' • AVG ' + Number(p.avgRating || 6.7).toFixed(1);

      const cell = tr.querySelector('td:last-child') || tr;
      cell.appendChild(badge);
    });
  }

  const style = document.createElement('style');
  style.textContent = `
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
    .u2-auth-card h2 {
      margin: 0 0 6px;
      font-size: 18px;
    }
    .u2-auth-sub {
      margin: 0 0 12px;
      font-size: 12px;
      color: #9cb0c9;
    }
    .u2-auth-tabs {
      display: flex;
      gap: 6px;
      margin-bottom: 12px;
    }
    .u2-mode-btn {
      flex: 1;
      padding: 8px;
      border-radius: 8px;
      border: 1px solid #3c5378;
      background: #1a273b;
      color: #dce7f7;
      font-weight: 700;
      font-size: 12px;
      cursor: pointer;
    }
    .u2-mode-btn.active {
      background: #227c51;
      border-color: #46d392;
      color: #fff;
    }
    .u2-lbl {
      display: block;
      font-size: 12px;
      margin: 8px 0 4px;
      color: #c7d6eb;
    }
    .u2-inp {
      width: 100%;
      box-sizing: border-box;
      padding: 9px 10px;
      border-radius: 8px;
      border: 1px solid #3c5378;
      background: #0d1420;
      color: #fff;
      font-size: 13px;
    }
    .u2-auth-msg {
      min-height: 18px;
      margin-top: 8px;
      font-size: 12px;
      font-weight: 700;
      color: #ff8596;
    }
    .u2-auth-submit {
      width: 100%;
      margin-top: 8px;
      padding: 10px;
      border-radius: 9px;
      border: none;
      background: #27a368;
      color: #07170f;
      font-weight: 800;
      font-size: 14px;
      cursor: pointer;
    }
    .u2-topbar {
      display: flex;
      gap: 6px;
      padding: 8px 10px;
      flex-wrap: wrap;
      background: rgba(11, 17, 27, 0.9);
      border-bottom: 1px solid #263752;
    }
    .u2-top-btn {
      flex: 1 1 110px;
      padding: 7px 9px;
      border-radius: 8px;
      border: 1px solid #394f73;
      background: #192538;
      color: #f0f5fc;
      font-size: 11.5px;
      font-weight: 700;
      cursor: pointer;
    }
    .u2-top-btn.active {
      background: #227c51;
      border-color: #46d392;
    }
    .u2-top-btn.out {
      flex: 0 0 auto;
      background: #2d1b22;
      border-color: #693442;
      color: #ff9aa8;
    }
    #u2-panel {
      padding: 10px;
    }
    .u2-panel-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 10px;
      padding-bottom: 8px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    .u2-back-btn {
      padding: 6px 11px;
      border-radius: 8px;
      border: 1px solid #4d6b9c;
      background: #223452;
      color: #fff;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    .u2-budget-pill {
      padding: 4px 8px;
      border-radius: 7px;
      background: rgba(56, 217, 137, 0.16);
      color: #5ce8a0;
      font-size: 11.5px;
      font-weight: 700;
    }
    .u2-box {
      background: #141e2e;
      border: 1px solid #2b3d59;
      border-radius: 12px;
      padding: 12px;
      color: #f2f6fc;
    }
    .u2-box h3 {
      margin: 0 0 4px;
      font-size: 15px;
    }
    .u2-hint {
      margin: 0 0 10px;
      font-size: 12px;
      color: #9cb0c9;
    }
    .u2-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      padding: 8px;
      margin: 6px 0;
      border-radius: 9px;
      background: #1b283d;
      border: 1px solid #2d4161;
    }
    .u2-item-main {
      flex: 1;
      min-width: 180px;
    }
    .u2-chip {
      font-size: 10px;
      padding: 2px 6px;
      border-radius: 5px;
      background: #0d1420;
      color: #bfd0e8;
    }
    .u2-pot {
      font-size: 11px;
      font-weight: 700;
      color: #5ce8a0;
    }
    .u2-sub {
      font-size: 11px;
      color: #a4b6cf;
      margin-top: 3px;
    }
    .u2-item-btns {
      display: flex;
      gap: 5px;
      flex-wrap: wrap;
    }
    .u2-act {
      padding: 6px 9px;
      border-radius: 7px;
      border: 1px solid #48628c;
      background: #273854;
      color: #fff;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
    }
    .u2-act.on {
      background: #237e53;
      border-color: #46d392;
    }
    .u2-act.ghost {
      background: transparent;
    }
    .u2-act.ok {
      background: #1e784b;
      border-color: #3cd084;
    }
    .u2-act.no {
      background: #782632;
      border-color: #d45567;
    }
    .st-ok { color: #5ce8a0; font-weight: 700; }
    .st-no { color: #ff7b8e; font-weight: 700; }
    .st-wait { color: #ffd166; font-weight: 700; }
    .u2-squad-stats {
      display: inline-block;
      margin-left: 6px;
      padding: 2px 6px;
      border-radius: 6px;
      font-size: 10px;
      font-weight: 700;
      background: rgba(92, 232, 160, 0.14);
      color: #9bf2c6;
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

  const prevRenderSquad = window.renderSquad;
  if (typeof prevRenderSquad === 'function') {
    window.renderSquad = function () {
      hydrateState();
      prevRenderSquad();
      enhanceSquadDisplay();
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
      return res;
    };
  }

  function boot() {
    ensureTopBar();
    hydrateState();
    enhanceSquadDisplay();
    showAuthOverlay();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
