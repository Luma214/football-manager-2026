/* FOOTBALL MANAGER 2026/27 – UPDATE 2 (upgrade2.js) – OPRAVA CHÝB
   - Tlačidlo "Späť" a bezpečné vrátenie do hry bez zaseknutia
   - Synchronizácia so skutočným rozpočtom hry a HUD
   - Správne rozpoznávanie alternatívnych pozícií (žiadny falošný výkričník)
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
      'GOALKEEPER': 'GK', 'GK': 'GK', 'BRANKÁR': 'GK', 'BRANKAR': 'GK',
      'CB': 'CB', 'LCB': 'CB', 'RCB': 'CB', 'CENTRE BACK': 'CB', 'CENTER BACK': 'CB', 'STOPER': 'CB', 'STOPÉR': 'CB',
      'LB': 'LB', 'LWB': 'LB', 'LEFT BACK': 'LB', 'ĽAVÝ OBRANCA': 'LB', 'LAVY OBRANCA': 'LB',
      'RB': 'RB', 'RWB': 'RB', 'RIGHT BACK': 'RB', 'PRAVÝ OBRANCA': 'RB', 'PRAVY OBRANCA': 'RB',
      'CDM': 'CDM', 'DEFENSIVE MIDFIELDER': 'CDM', 'DEFENZÍVNY ZÁLOŽNÍK': 'CDM',
      'CM': 'CM', 'CENTRAL MIDFIELDER': 'CM', 'STREDNÝ ZÁLOŽNÍK': 'CM', 'STREDNY ZALOZNY': 'CM', 'ZÁLOŽNÍK': 'CM', 'ZALOZNY': 'CM',
      'CAM': 'CAM', 'ATTACKING MIDFIELDER': 'CAM', 'OFENZÍVNY ZÁLOŽNÍK': 'CAM',
      'LM': 'LM', 'LEFT MIDFIELDER': 'LM', 'ĽAVÁ ZÁLOHA': 'LM', 'LAVA ZALOHA': 'LM',
      'RM': 'RM', 'RIGHT MIDFIELDER': 'RM', 'PRAVÁ ZÁLOHA': 'RM', 'PRAVA ZALOHA': 'RM',
      'LW': 'LW', 'LEFT WINGER': 'LW', 'ĽAVÉ KRÍDLO': 'LW', 'LAVE KRIDLO': 'LW', 'ĽAVÝ KRÍDELNÍK': 'LW',
      'RW': 'RW', 'RIGHT WINGER': 'RW', 'PRAVÉ KRÍDLO': 'RW', 'PRAVE KRIDLO': 'RW', 'PRAVÝ KRÍDELNÍK': 'RW',
      'ST': 'ST', 'CF': 'ST', 'FW': 'ST', 'STRIKER': 'ST', 'FORWARD': 'ST', 'ÚTOČNÍK': 'ST', 'UTOCNIK': 'ST', 'HROT': 'ST'
    };
    return map[k] || k;
  }

  function posGroup(pos) {
    const p = normPos(pos);
    if (p === 'GK') return 'GK';
    if (['CB', 'LB', 'RB'].includes(p)) return 'DEF';
    if (['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(p)) return 'MID';
    if (['LW', 'RW', 'ST'].includes(p)) return 'ATT';
    return 'OTHER';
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

  function getRealBudget() {
    if (typeof state === 'undefined' || !state) return 0;
    const keys = ['budget', 'money', 'transferBudget', 'clubBudget', 'balance', 'funds'];
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (state[k] !== undefined && state[k] !== null && Number.isFinite(Number(state[k]))) {
        return Number(state[k]);
      }
    }
    return 0;
  }

  function setRealBudget(newVal) {
    if (typeof state === 'undefined' || !state) return;
    const val = Math.max(0, Number(newVal) || 0);
    const keys = ['budget', 'money', 'transferBudget', 'clubBudget', 'balance', 'funds'];
    let updatedAny = false;
    keys.forEach(k => {
      if (state[k] !== undefined && state[k] !== null && Number.isFinite(Number(state[k]))) {
        state[k] = val;
        updatedAny = true;
      }
    });
    if (!updatedAny) {
      state.budget = val;
    }

    const hudBudget = document.getElementById('hud-budget');
    if (hudBudget) {
      hudBudget.textContent = typeof window.money === 'function' ? window.money(val) : formatMoney(val);
    }
  }

  function formatMoney(val) {
    const n = Number(val) || 0;
    if (typeof window.money === 'function') {
      try {
        return window.money(n);
      } catch (e) {}
    }
    if (Math.abs(n) >= 1000000) return (n / 1000000).toFixed(1) + 'M €';
    if (Math.abs(n) >= 1000) return Math.round(n / 1000) + 'k €';
    return n + ' €';
  }

  function ensurePlayerExtras(p) {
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
      const jitter = (seed % 3) - 1;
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

    if (!p.transferStatus) p.transferStatus = 'none';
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
    if (!Number.isFinite(Number(state.lastOfferRound))) {
      state.lastOfferRound = -1;
    }
  }

  function getAllowedPositions(player) {
    if (!player) return [];
    ensurePlayerExtras(player);
    const list = [player.pos]
      .concat(String(player.alt || '').split(/[,;/|]+/))
      .map(normPos)
      .filter(Boolean);
    return Array.from(new Set(list));
  }

  function calcPositionFit(player, role) {
    if (!player) return { val: '—', warn: false };
    const target = normPos(role);
    const allowed = getAllowedPositions(player);

    // Ak má hráč pozíciu v hlavných alebo alternatívnych pozíciách, hrá bez výkričníka a s plným OVR
    if (allowed.includes(target)) {
      return { val: Number(player.ovr) || 65, warn: false };
    }

    const g1 = posGroup(player.pos);
    const g2 = posGroup(target);
    let pen = 12;
    if (g1 === g2 && g1 !== 'OTHER') pen = 4;
    else if ((g1 === 'DEF' && g2 === 'MID') || (g1 === 'MID' && g2 === 'DEF')) pen = 8;
    else if ((g1 === 'MID' && g2 === 'ATT') || (g1 === 'ATT' && g2 === 'MID')) pen = 7;
    if (g1 === 'GK' || g2 === 'GK') pen = 25;

    return { val: Math.max(1, (Number(player.ovr) || 50) - pen), warn: true };
  }

  function fixPitchWarnings() {
    if (typeof state === 'undefined' || !state || !Array.isArray(state.players)) return;
    const pitch = document.getElementById('pitch-players');
    if (!pitch) return;

    const roles = (typeof FORMATIONS !== 'undefined' && FORMATIONS && (FORMATIONS[state.formation] || FORMATIONS['4-3-3'])) || [];
    const lineup = Array.isArray(state.lineup) ? state.lineup : [];

    // Opravíme karty v našom vlastnom layoute (.u-card / .fm-uniform-card) aj v pôvodnom layoute (.slot)
    const cards = pitch.querySelectorAll('.u-card, .fm-uniform-card, .slot');
    cards.forEach((card, idx) => {
      const pid = lineup[idx];
      const p = state.players.find(x => String(x.id) === String(pid));
      if (!p) return;

      const posBadge = card.querySelector('.u-pos, .fm-u-pos');
      const role = roles[idx] || (posBadge ? posBadge.textContent : p.pos);
      const fit = calcPositionFit(p, role);

      if (!fit.warn) {
        card.classList.remove('warn');
        card.style.borderColor = '';
        card.querySelectorAll('.warn, .warn-txt').forEach(el => {
          el.classList.remove('warn', 'warn-txt');
          el.style.color = '';
        });

        const ovrEl = card.querySelector('.u-ovr, .fm-u-ovr');
        if (ovrEl) ovrEl.textContent = String(fit.val);

        const subEl = card.querySelector('.u-sub, .fm-u-sub');
        if (subEl && /^!/.test((subEl.textContent || '').trim())) {
          subEl.textContent = p.age ? p.age + ' r.' : (p.alt || p.pos);
        }
      }
    });
  }

  function getMyPlayers() {
    ensureStateExtras();
    if (typeof state === 'undefined' || !state || !Array.isArray(state.players)) return [];
    return state.players.filter(p => p.club === state.club);
  }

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
      const mult = 0.85 + Math.random() * 0.35;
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
      const currentBudget = getRealBudget();
      setRealBudget(currentBudget + (Number(offer.amount) || 0));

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

    renderUpdate2Views();
  };

  let activeExtraTab = null;

  function setGameSectionsHidden(hide) {
    const panel = document.getElementById('u2-panel');
    const navBar = document.getElementById('u2-nav-bar');

    document.querySelectorAll('[id^="tab-"], .tab-content, section[data-tab], main > div, main > section').forEach(el => {
      if (el === panel || el === navBar || el.contains(panel) || el.contains(navBar)) return;
      if (hide) {
        if (el.dataset.u2SavedDisplay === undefined) {
          el.dataset.u2SavedDisplay = el.style.display || '';
        }
        el.style.display = 'none';
      } else if (el.dataset.u2SavedDisplay !== undefined) {
        el.style.display = el.dataset.u2SavedDisplay;
        delete el.dataset.u2SavedDisplay;
      }
    });
  }

  window.closeUpdate2Tab = function () {
    activeExtraTab = null;
    const panel = document.getElementById('u2-panel');
    if (panel) panel.style.display = 'none';
    setGameSectionsHidden(false);
    document.querySelectorAll('.u2-nav-btn').forEach(b => b.classList.remove('active-tab'));
    if (typeof window.renderAll === 'function') {
      try { window.renderAll(); } catch (e) {}
    }
  };

  window.openUpdate2Tab = function (tabName) {
    ensureStateExtras();
    generateOffersIfNeeded();

    if (activeExtraTab === tabName) {
      window.closeUpdate2Tab();
      return;
    }

    activeExtraTab = tabName;
    setGameSectionsHidden(true);

    document.querySelectorAll('.u2-nav-btn').forEach(b => {
      b.classList.toggle('active-tab', b.dataset.u2Tab === tabName);
    });

    const panel = document.getElementById('u2-panel');
    if (panel) {
      panel.style.display = 'block';
    }
    renderUpdate2Views();
  };

  function renderUpdate2Views() {
    ensureStateExtras();
    const panel = document.getElementById('u2-panel');
    if (!panel || !activeExtraTab) return;

    const budgetNow = getRealBudget();

    const backBar =
      '<div class="u2-back-row">' +
        '<button type="button" class="u2-back-btn" onclick="closeUpdate2Tab()">← Späť do hry</button>' +
        '<span class="u2-badge">Rozpočet: ' + esc(formatMoney(budgetNow)) + '</span>' +
      '</div>';

    if (activeExtraTab === 'sale') {
      const mine = getMyPlayers().sort((a, b) => (Number(b.ovr) || 0) - (Number(a.ovr) || 0));
      panel.innerHTML =
        '<div class="u2-card">' +
          backBar +
          '<div class="u2-head">' +
            '<h3>🏷️ Predaj, listina a hosťovanie</h3>' +
          '</div>' +
          '<p class="u2-note">Označ hráča na prestup alebo hosťovanie. Ponuky nájdeš v sekcii Správy.</p>' +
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
          backBar +
          '<div class="u2-head">' +
            '<h3>✉️ Správy a ponuky (' + offers.filter(o => o.status === 'pending').length + ' nové)</h3>' +
          '</div>' +
          (offers.length
            ? offers.map(o => {
                const kindText = o.type === 'loan' ? 'Ponuka na hosťovanie' : 'Ponuka na prestup';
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
      '<button type="button" class="u2-nav-btn" data-u2-tab="sale" onclick="openUpdate2Tab(\'sale\')">🏷️ Predaj / Hosťovanie</button>' +
      '<button type="button" class="u2-nav-btn" data-u2-tab="inbox" onclick="openUpdate2Tab(\'inbox\')">✉️ Správy</button>';

    navAnchor.parentNode.insertBefore(bar, navAnchor.nextSibling);

    const panel = document.createElement('div');
    panel.id = 'u2-panel';
    panel.style.display = 'none';
    bar.parentNode.insertBefore(panel, bar.nextSibling);

    document.addEventListener('click', ev => {
      const btn = ev.target.closest('button, a, [role="tab"]');
      if (!btn || !activeExtraTab) return;
      if (!btn.closest('#u2-nav-bar') && !btn.closest('#u2-panel')) {
        window.closeUpdate2Tab();
      }
    });
  }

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
    .u2-nav-btn.active-tab {
      background: #226948;
      border-color: #49d694;
    }
    .u2-back-row {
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
      border: 1px solid #5371a3;
      background: #243654;
      color: #ffffff;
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

  const prevConvert = window.convertPlayers;
  if (typeof prevConvert === 'function') {
    window.convertPlayers = function (rows) {
      const players = prevConvert(rows);
      if (Array.isArray(players)) players.forEach(ensurePlayerExtras);
      return players;
    };
  }

  const prevRenderTeam = window.renderTeam;
  if (typeof prevRenderTeam === 'function') {
    window.renderTeam = function (...args) {
      ensureStateExtras();
      const res = prevRenderTeam.apply(this, args);
      fixPitchWarnings();
      return res;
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
    fixPitchWarnings();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
