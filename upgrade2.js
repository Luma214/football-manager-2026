/* FOOTBALL MANAGER 2026/27 – UPDATE 2 (upgrade2.js)
   - Alternatívne pozície hráčov
   - Potenciál (podľa veku a ratingu) v súpiske
   - Asistencie a priemerné hodnotenie za zápas
   - Správa hráčov (prestupová listina / hosťovanie) + Správy (ponuky: odsúhlasiť / neodsúhlasiť)
*/
(function () {
  'use strict';

  function esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function normPos(pos) {
    const k = String(pos || '').trim().toUpperCase().replace(/[_-]+/g, ' ');
    const map = {
      'GOALKEEPER': 'GK', 'GK': 'GK',
      'CB': 'CB', 'LCB': 'CB', 'RCB': 'CB',
      'LB': 'LB', 'LWB': 'LB',
      'RB': 'RB', 'RWB': 'RB',
      'CDM': 'CDM', 'CM': 'CM', 'CAM': 'CAM',
      'LM': 'LM', 'LW': 'LW',
      'RM': 'RM', 'RW': 'RW',
      'ST': 'ST', 'CF': 'ST'
    };
    return map[k] || k;
  }

  // Realistické alternatívne pozície podľa hlavnej pozície hráča
  const ALT_POS_MAP = {
    'GK': [],
    'CB': ['CDM', 'LB', 'RB'],
    'LB': ['LWB', 'LM', 'CB'],
    'RB': ['RWB', 'RM', 'CB'],
    'CDM': ['CM', 'CB'],
    'CM': ['CDM', 'CAM', 'LM', 'RM'],
    'CAM': ['CM', 'LW', 'RW', 'ST'],
    'LM': ['LW', 'CM', 'LB'],
    'RM': ['RW', 'CM', 'RB'],
    'LW': ['LM', 'RW', 'CAM', 'ST'],
    'RW': ['RM', 'LW', 'CAM', 'ST'],
    'ST': ['CAM', 'LW', 'RW']
  };

  function ensurePlayerExtras(p) {
    if (!p || typeof p !== 'object') return p;
    const main = normPos(p.pos || 'CM');
    p.pos = main;

    const existingAlt = String(p.alt || '')
      .split(/[,;/|]+/)
      .map(normPos)
      .filter(x => x && x !== main);

    const suggested = (ALT_POS_MAP[main] || []).filter(x => x !== main);
    // Ak hráč zatiaľ nemá alternatívy, priradíme mu realistické pozície podľa pozície a deterministicky podľa ID
    if (!existingAlt.length && suggested.length) {
      const seed = String(p.id || p.name || '0')
        .split('')
        .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      const count = suggested.length >= 2 ? (seed % 2) + 1 : 1;
      const picked = [];
      for (let i = 0; i < count; i++) {
        picked.push(suggested[(seed + i) % suggested.length]);
      }
      p.alt = picked.join(', ');
    } else if (existingAlt.length) {
      p.alt = existingAlt.join(', ');
    }

    const ovr = Math.max(45, Math.min(99, Number(p.ovr) || 65));
    const age = Number(p.age) || 24;
    let pot = Number(p.potential);

    if (!Number.isFinite(pot) || pot < ovr) {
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
      const jitter = (seed % 3) - 1; // -1, 0, +1
      pot = Math.min(99, Math.max(ovr, ovr + gain + jitter));
    }
    p.potential = Math.round(pot);

    if (!Number.isFinite(Number(p.assists))) p.assists = 0;
    if (!Number.isFinite(Number(p.goals))) p.goals = 0;
    if (!Number.isFinite(Number(p.apps))) p.apps = 0;
    if (!Number.isFinite(Number(p.ratingSum))) p.ratingSum = 0;
    if (!Number.isFinite(Number(p.avgRating))) {
      p.avgRating = p.apps > 0 ? Number((p.ratingSum / p.apps).toFixed(2)) : 6.7;
    }

    if (!p.transferStatus) p.transferStatus = 'none'; // 'none' | 'listed' | 'loan'
    return p;
  }

  function ensureStateExtras() {
    if (typeof state === 'undefined' || !state) return;
    if (Array.isArray(state.players)) {
      state.players.forEach(ensurePlayerExtras);
    }
    if (!Array.isArray(state.inboxOffers)) {
      state.inboxOffers = [];
    }
    if (!Number.isFinite(Number(state.budget))) {
      state.budget = 25000000;
    }
    if (!Number.isFinite(Number(state.lastOfferRound))) {
      state.lastOfferRound = -1;
    }
  }

  function formatMoney(val) {
    const n = Number(val) || 0;
    if (Math.abs(n) >= 1000000) return (n / 1000000).toFixed(1) + 'M €';
    if (Math.abs(n) >= 1000) return Math.round(n / 1000) + 'k €';
    return n + ' €';
  }

  function getMyPlayers() {
    ensureStateExtras();
    if (typeof state === 'undefined' || !state || !Array.isArray(state.players)) return [];
    return state.players.filter(p => p.club === state.club);
  }

  // Generovanie ponúk na hráčov na prestupovej listine alebo hosťovaní
  function generateOffersIfNeeded() {
    ensureStateExtras();
    if (typeof state === 'undefined' || !state) return;
    const round = Number(state.round ?? state.matchday ?? state.week ?? 0);
    if (state.lastOfferRound === round && state.inboxOffers.length > 0) return;

    const candidateClubs = ['Real Madrid', 'Atlético Madrid', 'Arsenal', 'Borussia Dortmund', 'Inter', 'Milan', 'Napoli', 'Aston Villa', 'Leverkusen', 'Marseille']
      .filter(c => c !== state.club);

    const eligible = getMyPlayers().filter(p => p.transferStatus === 'listed' || p.transferStatus === 'loan');
    if (!eligible.length) {
      state.lastOfferRound = round;
      return;
    }

    const pick = eligible[Math.floor(Math.random() * eligible.length)];
    const alreadyPending = state.inboxOffers.some(o => String(o.playerId) === String(pick.id) && o.status === 'pending');
    if (alreadyPending) {
      state.lastOfferRound = round;
      return;
    }

    const club = candidateClubs[Math.floor(Math.random() * candidateClubs.length)] || 'FC Porto';
    const basePrice = Number(pick.price) || (typeof window.estimateValue === 'function' ? window.estimateValue(pick) : 5000000);

    if (pick.transferStatus === 'loan') {
      const loanFee = Math.max(100000, Math.round((basePrice * 0.12) / 50000) * 50000);
      state.inboxOffers.unshift({
        id: 'off_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        type: 'loan',
        playerId: pick.id,
        playerName: pick.name,
        pos: pick.pos,
        ovr: pick.ovr,
        club: club,
        amount: loanFee,
        status: 'pending'
      });
    } else {
      const mult = 0.85 + Math.random() * 0.35; // 85% až 120% odhadu
      const offerSum = Math.max(200000, Math.round((basePrice * mult) / 100000) * 100000);
      state.inboxOffers.unshift({
        id: 'off_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        type: 'transfer',
        playerId: pick.id,
        playerName: pick.name,
        pos: pick.pos,
        ovr: pick.ovr,
        club: club,
        amount: offerSum,
        status: 'pending'
      });
    }

    state.lastOfferRound = round;
  }

  window.setPlayerTransferStatus = function (playerId, status) {
    ensureStateExtras();
    const p = state.players.find(x => String(x.id) === String(playerId));
    if (!p) return;
    p.transferStatus = status;
    if (status === 'listed' || status === 'loan') {
      generateOffersIfNeeded();
    }
    renderUpdate2Views();
  };

  window.decideOffer = function (offerId, accept) {
    ensureStateExtras();
    const offer = state.inboxOffers.find(o => o.id === offerId);
    if (!offer || offer.status !== 'pending') return;

    const player = state.players.find(x => String(x.id) === String(offer.playerId));

    if (accept) {
      offer.status = 'accepted';
      state.budget = (Number(state.budget) || 0) + (Number(offer.amount) || 0);

      if (offer.type === 'transfer') {
        if (player) {
          player.club = offer.club;
          player.transferStatus = 'none';
        }
        if (Array.isArray(state.lineup)) {
          state.lineup = state.lineup.filter(id => String(id) !== String(offer.playerId));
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
    } else {
      offer.status = 'rejected';
    }

    renderUpdate2Views();
  };

  let activeExtraTab = null; // 'sale' | 'inbox' | null

  window.openUpdate2Tab = function (tabName) {
    ensureStateExtras();
    generateOffersIfNeeded();
    activeExtraTab = tabName;

    // Skryjeme bežné sekcie a ukážeme náš panel
    document.querySelectorAll('[id^="tab-"], .tab-content, section[data-tab]').forEach(el => {
      if (el.id !== 'u2-panel') {
        el.dataset.u2PrevDisplay = el.style.display;
        el.style.display = 'none';
      }
    });

    const panel = document.getElementById('u2-panel');
    if (panel) {
      panel.style.display = 'block';
    }
    renderUpdate2Views();
  };

  function closeExtraTabIfNeeded() {
    if (!activeExtraTab) return;
    activeExtraTab = null;
    const panel = document.getElementById('u2-panel');
    if (panel) panel.style.display = 'none';
    document.querySelectorAll('[id^="tab-"], .tab-content, section[data-tab]').forEach(el => {
      if (el.id !== 'u2-panel' && el.dataset.u2PrevDisplay !== undefined) {
        el.style.display = el.dataset.u2PrevDisplay;
      }
    });
  }

  function renderUpdate2Views() {
    ensureStateExtras();
    const panel = document.getElementById('u2-panel');
    if (!panel || !activeExtraTab) return;

    if (activeExtraTab === 'sale') {
      const mine = getMyPlayers().sort((a, b) => (Number(b.ovr) || 0) - (Number(a.ovr) || 0));
      panel.innerHTML =
        '<div class="u2-card">' +
          '<div class="u2-head">' +
            '<h3>🏷️ Predaj, listina a hosťovanie</h3>' +
            '<span class="u2-badge">Rozpočet: ' + esc(formatMoney(state.budget)) + '</span>' +
          '</div>' +
          '<p class="u2-note">Nastav hráčovi prestupovú listinu alebo hosťovanie. Ponuky budú chodiť v sekcii Správy.</p>' +
          mine.map(p => {
            const st = p.transferStatus || 'none';
            const stLabel =
              st === 'listed' ? 'Na prestupovej listine' :
              st === 'loan' ? 'Ponúknutý na hosťovanie' :
              st === 'loaned_out' ? 'Na hosťovaní v ' + esc(p.loanedTo || 'klube') :
              'V kádri';

            return (
              '<div class="u2-row">' +
                '<div class="u2-info">' +
                  '<b>' + esc(p.name) + '</b> ' +
                  '<span class="u2-tag">' + esc(p.pos) + (p.alt ? ' / ' + esc(p.alt) : '') + '</span> ' +
                  '<span class="u2-ovr">OVR ' + esc(p.ovr) + ' → POT ' + esc(p.potential) + '</span>' +
                  '<div class="u2-sub">' + stLabel + (p.age ? ' • ' + esc(p.age) + ' r.' : '') + ' • Odhad ' + esc(formatMoney(p.price)) + '</div>' +
                '</div>' +
                '<div class="u2-actions">' +
                  '<button type="button" class="u2-btn' + (st === 'listed' ? ' active' : '') + '" onclick="setPlayerTransferStatus(\'' + esc(p.id) + '\',\'listed\')">Prestup</button>' +
                  '<button type="button" class="u2-btn' + (st === 'loan' ? ' active' : '') + '" onclick="setPlayerTransferStatus(\'' + esc(p.id) + '\',\'loan\')">Hosťovanie</button>' +
                  '<button type="button" class="u2-btn ghost" onclick="setPlayerTransferStatus(\'' + esc(p.id) + '\',\'none\')">Zrušiť</button>' +
                '</div>' +
              '</div>'
            );
          }).join('') +
        '</div>';
    } else if (activeExtraTab === 'inbox') {
      generateOffersIfNeeded();
      const offers = state.inboxOffers || [];
      panel.innerHTML =
        '<div class="u2-card">' +
          '<div class="u2-head">' +
            '<h3>✉️ Správy a ponuky (' + offers.filter(o => o.status === 'pending').length + ' nové)</h3>' +
            '<span class="u2-badge">Rozpočet: ' + esc(formatMoney(state.budget)) + '</span>' +
          '</div>' +
          (offers.length
            ? offers.map(o => {
                const kindText = o.type === 'loan' ? 'Ponuka na hosťovanie (poplatok)' : 'Ponuka na prestup';
                const statusBadge =
                  o.status === 'accepted' ? '<span class="u2-ok">Odsúhlasené</span>' :
                  o.status === 'rejected' ? '<span class="u2-no">Neodsúhlasené</span>' :
                  '<span class="u2-wait">Čaká na rozhodnutie</span>';

                return (
                  '<div class="u2-row">' +
                    '<div class="u2-info">' +
                      '<b>' + esc(o.club) + '</b> → <b>' + esc(o.playerName) + '</b> <span class="u2-tag">' + esc(o.pos) + ' • ' + esc(o.ovr) + '</span>' +
                      '<div class="u2-sub">' + kindText + ': <b>' + esc(formatMoney(o.amount)) + '</b> • ' + statusBadge + '</div>' +
                    '</div>' +
                    '<div class="u2-actions">' +
                      (o.status === 'pending'
                        ? '<button type="button" class="u2-btn ok" onclick="decideOffer(\'' + esc(o.id) + '\',true)">Odsúhlasiť</button>' +
                          '<button type="button" class="u2-btn no" onclick="decideOffer(\'' + esc(o.id) + '\',false)">Neodsúhlasiť</button>'
                        : '') +
                    '</div>' +
                  '</div>'
                );
              }).join('')
            : '<p class="u2-note">Zatiaľ nemáš žiadne ponuky. Zarad hráča na prestupovú listinu alebo hosťovanie v sekcii Predaj.</p>') +
        '</div>';
    }
  }

  function injectNavButtons() {
    if (document.getElementById('u2-nav-bar')) return;
    const navAnchor =
      document.querySelector('nav, .tabs, .nav, header') ||
      document.body.firstElementChild;
    if (!navAnchor) return;

    const bar = document.createElement('div');
    bar.id = 'u2-nav-bar';
    bar.className = 'u2-nav-bar';
    bar.innerHTML =
      '<button type="button" class="u2-nav-btn" onclick="openUpdate2Tab(\'sale\')">🏷️ Predaj / Hosťovanie</button>' +
      '<button type="button" class="u2-nav-btn" onclick="openUpdate2Tab(\'inbox\')">✉️ Správy</button>';

    navAnchor.parentNode.insertBefore(bar, navAnchor.nextSibling);

    const panel = document.createElement('div');
    panel.id = 'u2-panel';
    panel.style.display = 'none';
    bar.parentNode.insertBefore(panel, bar.nextSibling);

    // Pri kliknutí na iné navigačné tlačidlo zavrieme náš panel
    document.addEventListener('click', ev => {
      const btn = ev.target.closest('button, a, [role="tab"]');
      if (!btn) return;
      if (!btn.closest('#u2-nav-bar') && !btn.closest('#u2-panel')) {
        closeExtraTabIfNeeded();
      }
    });
  }

  // Rozšírenie súpisky o POT, alternatívne pozície, asistencie a priemerné hodnotenie zápasu
  function enhanceSquadTable() {
    ensureStateExtras();
    const squadRoot = document.getElementById('tab-squad') || document.getElementById('squad');
    if (!squadRoot) return;

    const rows = squadRoot.querySelectorAll('table tr, .squad-row, .player-row');
    const myPlayers = getMyPlayers();

    rows.forEach((tr, idx) => {
      if (tr.querySelector('th')) return;
      if (tr.dataset.u2Done === '1') return;

      const text = tr.textContent || '';
      const matched = myPlayers.find(p => p.name && text.includes(p.name)) || myPlayers[idx];
      if (!matched) return;

      tr.dataset.u2Done = '1';
      const extraSpan = document.createElement('span');
      extraSpan.className = 'u2-stat-pill';
      extraSpan.textContent =
        'POT ' + matched.potential +
        ' • ALT: ' + (matched.alt || '—') +
        ' • AST ' + matched.assists +
        ' • AVG ' + Number(matched.avgRating || 6.7).toFixed(1);

      const targetCell = tr.querySelector('td:last-child') || tr;
      targetCell.appendChild(extraSpan);
    });
  }

  const style = document.createElement('style');
  style.textContent = `
    .u2-nav-bar {
      display: flex;
      gap: 8px;
      padding: 6px 10px;
      flex-wrap: wrap;
    }
    .u2-nav-btn {
      flex: 1 1 140px;
      padding: 8px 10px;
      border-radius: 9px;
      border: 1px solid #3c5175;
      background: #1a263a;
      color: #f2f6fc;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    .u2-card {
      margin: 8px 10px;
      padding: 12px;
      border-radius: 12px;
      background: #141e2e;
      border: 1px solid #2b3d59;
      color: #f2f6fc;
    }
    .u2-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
      flex-wrap: wrap;
    }
    .u2-head h3 {
      margin: 0;
      font-size: 15px;
    }
    .u2-badge {
      font-size: 11px;
      font-weight: 700;
      padding: 4px 8px;
      border-radius: 7px;
      background: rgba(56, 217, 137, 0.16);
      color: #5ce8a0;
    }
    .u2-note {
      font-size: 12px;
      color: #9fb1c9;
      margin: 4px 0 10px;
    }
    .u2-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding: 8px;
      margin: 6px 0;
      border-radius: 9px;
      background: #1c293e;
      border: 1px solid #2e4263;
      flex-wrap: wrap;
    }
    .u2-info {
      min-width: 180px;
      flex: 1;
    }
    .u2-tag {
      font-size: 10px;
      padding: 2px 6px;
      border-radius: 5px;
      background: #0e1521;
      color: #b7c8e0;
    }
    .u2-ovr {
      font-size: 11px;
      font-weight: 700;
      color: #5ce8a0;
    }
    .u2-sub {
      font-size: 11px;
      color: #a8b9d1;
      margin-top: 3px;
    }
    .u2-actions {
      display: flex;
      gap: 5px;
      flex-wrap: wrap;
    }
    .u2-btn {
      padding: 6px 9px;
      font-size: 11px;
      font-weight: 700;
      border-radius: 7px;
      border: 1px solid #48628c;
      background: #273854;
      color: #fff;
      cursor: pointer;
    }
    .u2-btn.active {
      background: #248a5b;
      border-color: #46d392;
    }
    .u2-btn.ghost {
      background: transparent;
    }
    .u2-btn.ok {
      background: #1f7a4c;
      border-color: #3cd084;
    }
    .u2-btn.no {
      background: #7c2834;
      border-color: #d45567;
    }
    .u2-ok { color: #5ce8a0; font-weight: 700; }
    .u2-no { color: #ff7b8e; font-weight: 700; }
    .u2-wait { color: #ffd166; font-weight: 700; }
    .u2-stat-pill {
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

  // Napojenie na existujúce funkcie hry
  const prevConvert = window.convertPlayers;
  if (typeof prevConvert === 'function') {
    window.convertPlayers = function (rows) {
      const players = prevConvert(rows);
      if (Array.isArray(players)) players.forEach(ensurePlayerExtras);
      return players;
    };
  }

  const prevRenderSquad = window.renderSquad;
  if (typeof prevRenderSquad === 'function') {
    window.renderSquad = function () {
      ensureStateExtras();
      prevRenderSquad();
      enhanceSquadTable();
    };
  }

  const prevSimMatch = window.simulateMatch || window.playMatch;
  if (typeof prevSimMatch === 'function') {
    const fnName = window.simulateMatch ? 'simulateMatch' : 'playMatch';
    window[fnName] = function (...args) {
      ensureStateExtras();
      const res = prevSimMatch.apply(this, args);
      // Po zápase pripočítame asistencie a priemerné hodnotenie k aktívnym hráčom v zostave
      const lineupIds = Array.isArray(state.lineup) ? state.lineup.map(String) : [];
      lineupIds.forEach(pid => {
        const pl = state.players.find(x => String(x.id) === pid);
        if (!pl) return;
        pl.apps = (Number(pl.apps) || 0) + 1;
        if (Math.random() < 0.14) {
          pl.assists = (Number(pl.assists) || 0) + 1;
        }
        const matchGrade = Number((6.2 + Math.random() * 2.3).toFixed(1));
        pl.ratingSum = (Number(pl.ratingSum) || 0) + matchGrade;
        pl.avgRating = Number((pl.ratingSum / pl.apps).toFixed(2));
      });
      generateOffersIfNeeded();
      return res;
    };
  }

  function init() {
    injectNavButtons();
    ensureStateExtras();
    enhanceSquadTable();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
