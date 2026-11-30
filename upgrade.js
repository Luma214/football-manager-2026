(function () {
  'use strict';

  const SEASON_DATE = new Date(2026, 8, 12);

  function esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function shortName(name) {
    const t = String(name || '').trim();
    if (!t) return 'Voľné';
    const parts = t.split(/\s+/);
    const last = parts[parts.length - 1];
    return last.length <= 10 ? last : t.slice(0, 9) + '…';
  }

  function calcAge(bd) {
    if (!bd) return 0;
    const s = String(bd).trim();
    let d = null;
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
      const p = s.slice(0, 10).split('-').map(Number);
      d = new Date(p[0], p[1] - 1, p[2]);
    } else if (/^\d{1,2}[./-]\d{1,2}[./-]\d{4}$/.test(s)) {
      const p = s.split(/[./-]/).map(Number);
      d = new Date(p[2], p[1] - 1, p[0]);
    }
    if (!d || Number.isNaN(d.getTime()) || d > SEASON_DATE) return 0;
    let age = SEASON_DATE.getFullYear() - d.getFullYear();
    if (SEASON_DATE.getMonth() < d.getMonth() || (SEASON_DATE.getMonth() === d.getMonth() && SEASON_DATE.getDate() < d.getDate())) {
      age--;
    }
    return Math.max(0, age);
  }

  window.ageFromDate = calcAge;

  window.estimateValue = function (p) {
    const ovr = Math.max(1, Math.min(99, Number(p && p.ovr) || 1));
    const age = Number(p && p.age) || 0;
    const pot = Number(p && p.potential) || 0;
    const base = Math.pow(Math.max(1, ovr - 45), 3) * 1200;
    let af = 1;
    if (age > 0 && age <= 20) af = 1.85;
    else if (age > 0 && age <= 23) af = 1.6;
    else if (age > 0 && age <= 26) af = 1.3;
    else if (age > 0 && age <= 32) af = 0.7;
    else if (age > 32) af = 0.45;
    const pb = pot > ovr ? Math.min(1.4, 1 + (pot - ovr) * 0.035) : 1;
    return Math.max(100000, Math.round((base * af * pb) / 100000) * 100000);
  };

  const prevConvert = window.convertPlayers;
  if (typeof prevConvert === 'function') {
    window.convertPlayers = function (rows) {
      const players = prevConvert(rows);
      const map = new Map((rows || []).map(r => [String(r.player_id || '').trim(), r]));
      players.forEach(p => {
        const row = map.get(String(p.id));
        if (row) {
          const age = calcAge(row.birthdate);
          if (age > 0) p.age = age;
          const pot = Number(row.potential_rating ?? row.potential ?? row.potential_overall);
          if (Number.isFinite(pot) && pot >= p.ovr && pot <= 99) p.potential = pot;
        }
        p.price = window.estimateValue(p);
      });
      return players;
    };
  }

  function normPos(pos) {
    const k = String(pos || '').trim().toUpperCase().replace(/[_-]+/g, ' ');
    const m = {
      'GOALKEEPER': 'GK', 'GK': 'GK', 'CB': 'CB', 'LCB': 'CB', 'RCB': 'CB',
      'LB': 'LB', 'RB': 'RB', 'LWB': 'LWB', 'RWB': 'RWB',
      'CDM': 'CDM', 'CM': 'CM', 'CAM': 'CAM', 'LM': 'LM', 'RM': 'RM',
      'LW': 'LW', 'RW': 'RW', 'ST': 'ST', 'CF': 'CF'
    };
    return m[k] || k;
  }

  function posGroup(pos) {
    if (pos === 'GK') return 'GK';
    if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos)) return 'DEF';
    if (['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(pos)) return 'MID';
    if (['LW', 'RW', 'ST', 'CF'].includes(pos)) return 'ATT';
    return 'OTHER';
  }

  function fitRating(player, role) {
    if (!player) return { val: '—', warn: false };
    const target = normPos(role);
    const list = [player.pos].concat(String(player.alt || '').split(/[,;/|]+/)).map(normPos).filter(Boolean);
    if (list.includes(target)) return { val: player.ovr, warn: false };
    const g1 = posGroup(normPos(player.pos));
    const g2 = posGroup(target);
    let pen = 14;
    if (g1 === g2 && g1 !== 'OTHER') pen = 4;
    else if ((g1 === 'DEF' && g2 === 'MID') || (g1 === 'MID' && g2 === 'DEF')) pen = 9;
    else if ((g1 === 'MID' && g2 === 'ATT') || (g1 === 'ATT' && g2 === 'MID')) pen = 8;
    if (g1 === 'GK' || g2 === 'GK') pen = 28;
    return { val: Math.max(1, (Number(player.ovr) || 50) - pen), warn: true };
  }

  function getClubSquad() {
    if (typeof state === 'undefined' || !state || !Array.isArray(state.players)) return [];
    return state.players.filter(p => p.club === state.club);
  }

  function getRoles() {
    const forms = (typeof FORMATIONS !== 'undefined' && FORMATIONS) || {};
    return (forms[state.formation] || forms['4-3-3'] || ['GK','LB','CB','CB','RB','CDM','CM','CM','LW','ST','RW']).slice(0, 11);
  }

  function getRows(form, roles) {
    const m = {
      '4-3-3': [1, 4, 3, 3],
      '4-2-3-1': [1, 4, 2, 3, 1],
      '4-4-2': [1, 4, 4, 2],
      '4-1-4-1': [1, 4, 1, 4, 1],
      '4-3-2-1': [1, 4, 3, 2, 1],
      '4-2-2-2': [1, 4, 2, 2, 2],
      '4-5-1': [1, 4, 5, 1],
      '4-1-2-1-2': [1, 4, 1, 2, 1, 2],
      '3-4-3': [1, 3, 4, 3],
      '3-5-2': [1, 3, 5, 2],
      '5-3-2': [1, 5, 3, 2],
      '5-2-3': [1, 5, 2, 3]
    };
    if (m[form]) return m[form];
    const rows = [];
    let prev = null;
    roles.forEach(r => {
      const g = posGroup(normPos(r));
      if (g !== prev) {
        rows.push(1);
        prev = g;
      } else {
        rows[rows.length - 1]++;
      }
    });
    return rows;
  }

  function ensureOrder() {
    if (typeof state === 'undefined' || !state) return [];
    if (!Array.isArray(state.lineup)) state.lineup = [];
    const set = new Set(state.lineup.map(String));
    const pool = getClubSquad()
      .filter(p => !set.has(String(p.id)))
      .sort((a, b) => (Number(b.ovr) || 0) - (Number(a.ovr) || 0))
      .map(p => p.id);
    if (!Array.isArray(state.squadOrder)) {
      state.squadOrder = pool;
    } else {
      const kept = state.squadOrder.filter(id => !set.has(String(id)) && pool.some(x => String(x) === String(id)));
      const add = pool.filter(id => !kept.some(x => String(x) === String(id)));
      state.squadOrder = kept.concat(add);
    }
    return state.squadOrder;
  }

  let picked = null;

  window.resetLineup = function () {
    if (typeof state === 'undefined' || !state) return;
    const roles = getRoles();
    const pool = getClubSquad().slice();
    const chosen = [];
    roles.forEach(role => {
      if (!pool.length) return;
      pool.sort((a, b) => (Number(fitRating(b, role).val) || 0) - (Number(fitRating(a, role).val) || 0) || (Number(b.ovr) || 0) - (Number(a.ovr) || 0));
      chosen.push(pool.shift().id);
    });
    state.lineup = chosen;
    state.squadOrder = null;
    ensureOrder();
    picked = null;
    if (typeof selectedSlot !== 'undefined') selectedSlot = null;
  };

  window.pickSwap = function (zone, idx) {
    if (typeof state === 'undefined' || !state) return;
    const order = ensureOrder();
    const i = Number(idx);

    if (!picked) {
      picked = { zone, idx: i };
      if (zone === 'lineup' && typeof selectedSlot !== 'undefined') selectedSlot = i;
      window.renderTeam();
      return;
    }

    if (picked.zone === zone && picked.idx === i) {
      picked = null;
      if (typeof selectedSlot !== 'undefined') selectedSlot = null;
      window.renderTeam();
      return;
    }

    const read = item => item.zone === 'lineup' ? state.lineup[item.idx] : order[item.idx];
    const write = (item, val) => {
      if (item.zone === 'lineup') state.lineup[item.idx] = val;
      else order[item.idx] = val;
    };

    const aVal = read(picked);
    const bVal = read({ zone, idx: i });
    write(picked, bVal);
    write({ zone, idx: i }, aVal);
    state.squadOrder = order.filter(Boolean);

    picked = null;
    if (typeof selectedSlot !== 'undefined') selectedSlot = null;
    window.renderTeam();
  };

  window.swapPlayer = function (id) {
    if (typeof state === 'undefined' || !state) return;
    const s = String(id || '');
    const lIdx = state.lineup ? state.lineup.findIndex(x => String(x) === s) : -1;
    if (lIdx >= 0) return window.pickSwap('lineup', lIdx);
    const order = ensureOrder();
    const oIdx = order.findIndex(x => String(x) === s);
    if (oIdx >= 0) return window.pickSwap(oIdx < 7 ? 'bench' : 'reserves', oIdx);
  };

  function setupMenu() {
    const startBtn = Array.from(document.querySelectorAll('button')).find(b =>
      /začať|nová kariéra|hrať/i.test((b.textContent || '').trim())
    );
    const nameInput = document.querySelector('#coach, input[type="text"], input:not([type])');
    const box = (nameInput && (nameInput.closest('section, .card, .panel, .box, form') || nameInput.parentElement)) || (startBtn && startBtn.parentElement);
    if (!box || box.dataset.menuReady === '1') return;
    box.dataset.menuReady = '1';

    if (startBtn && nameInput && startBtn.parentNode === box) {
      const hiddenItems = Array.from(box.children).filter(el =>
        el !== startBtn && !/^H[1-6]$/.test(el.tagName) && !el.contains(startBtn)
      );
      if (hiddenItems.length) {
        hiddenItems.forEach(el => { el.style.display = 'none'; });
        const playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.textContent = 'Hrať';
        playBtn.style.cssText = 'width:100%;padding:12px;margin:8px 0;background:#28b463;color:#08160e;font-weight:800;font-size:15px;border:none;border-radius:10px;cursor:pointer;';
        startBtn.style.display = 'none';
        startBtn.parentNode.insertBefore(playBtn, startBtn);
        playBtn.addEventListener('click', () => {
          hiddenItems.forEach(el => { el.style.display = ''; });
          playBtn.style.display = 'none';
          startBtn.style.display = '';
          nameInput.focus();
        });
      }
    }

    const credit = document.createElement('div');
    credit.textContent = 'Tvorca hry: Michal Erdely';
    credit.style.cssText = 'margin-top:12px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.12);text-align:center;font-size:12px;opacity:0.75;';
    box.appendChild(credit);
  }

  const css = document.createElement('style');
  css.textContent = `
    body { background:#0d131d; color:#f2f6fc; }
    .card, .panel, .box { border-radius:12px; }
    #tab-team .pitch { background:linear-gradient(180deg,#124f33,#186843)!important; border-radius:14px!important; padding:10px 6px!important; }
    #tab-team .pitch-row { display:flex!important; flex-direction:row!important; justify-content:center!important; gap:5px!important; margin:8px 0!important; }
    #tab-team .slot, #tab-team .u-card {
      flex:0 0 62px!important; width:62px!important; height:66px!important; min-width:62px!important; max-width:62px!important; min-height:66px!important; max-height:66px!important;
      box-sizing:border-box!important; display:flex!important; flex-direction:column!important; justify-content:space-between!important; align-items:center!important;
      background:#0f1b29!important; border:1px solid rgba(155,231,190,0.4)!important; border-radius:9px!important; padding:4px!important; margin:0!important; cursor:pointer!important; overflow:hidden!important;
    }
    #tab-team .u-card.sel { border:2px solid #ffd166!important; background:#2b2716!important; }
    #tab-team .u-card.warn { border-color:#ffb703!important; }
    #tab-team .u-top { width:100%; display:flex; justify-content:space-between; font-size:8.5px; font-weight:800; }
    #tab-team .u-pos { color:#8ef2be; }
    #tab-team .u-ovr { color:#38d989; font-size:10.5px; }
    #tab-team .u-name { width:100%; text-align:center; font-size:9px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    #tab-team .u-sub { width:100%; text-align:center; font-size:8px; color:#9fb2c8; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    #tab-team .u-sub.warn, #tab-team .u-ovr.warn { color:#ffd166; font-weight:700; }
    #tab-team .u-row { display:flex; align-items:center; justify-content:space-between; gap:6px; background:#192334; border:1px solid #2b3a54; border-radius:8px; padding:5px 8px; margin:4px 0; }
    #tab-team .u-row.sel { border-color:#ffd166; background:#2c2816; }
    #tab-team .u-left { display:flex; align-items:center; gap:6px; min-width:0; flex:1; }
    #tab-team .u-r-ovr { font-size:11px; font-weight:800; color:#38d989; }
    #tab-team .u-r-pos { font-size:9px; background:#0e1520; padding:2px 5px; border-radius:5px; }
    #tab-team .u-r-name { font-size:11.5px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    #tab-team .u-r-age { font-size:10px; color:#98a8be; }
    #tab-team .u-btn { width:auto!important; margin:0!important; padding:4px 8px!important; font-size:10.5px!important; border-radius:7px!important; background:#263650!important; color:#fff!important; border:1px solid #3d547a!important; }
  `;
  document.head.appendChild(css);

  function rowHtml(p, zone, idx) {
    const isSel = picked && picked.zone === zone && picked.idx === idx;
    return (
      '<div class="u-row' + (isSel ? ' sel' : '') + '">' +
        '<div class="u-left">' +
          '<span class="u-r-ovr">' + esc(p.ovr) + '</span>' +
          '<span class="u-r-pos">' + esc(p.pos) + '</span>' +
          '<span class="u-r-name">' + esc(p.name) + '</span>' +
          (p.age ? '<span class="u-r-age">' + esc(p.age) + ' r.</span>' : '') +
        '</div>' +
        '<button type="button" class="u-btn" onclick="pickSwap(\'' + zone + '\',' + idx + ')">' + (isSel ? 'Zrušiť' : 'Vymeniť') + '</button>' +
      '</div>'
    );
  }

  window.playerButton = function (p) {
    const order = ensureOrder();
    const idx = Math.max(0, order.findIndex(id => String(id) === String(p.id)));
    return rowHtml(p, idx < 7 ? 'bench' : 'reserves', idx);
  };

  window.renderTeam = function () {
    setupMenu();
    if (typeof state === 'undefined' || !state || !Array.isArray(state.players)) return;
    const pitch = document.getElementById('pitch-players');
    const benchEl = document.getElementById('bench');
    const resEl = document.getElementById('reserves');
    if (!pitch || !benchEl || !resEl) return;

    const roles = getRoles();
    const lineup = Array.isArray(state.lineup) ? state.lineup : [];
    const rows = getRows(state.formation, roles);
    const order = ensureOrder();

    let html = '';
    let idx = 0;
    rows.forEach(count => {
      html += '<div class="pitch-row">';
      for (let i = 0; i < count && idx < 11; i++) {
        const slot = idx++;
        const p = state.players.find(x => String(x.id) === String(lineup[slot]));
        const role = roles[slot] || 'CM';
        const fit = fitRating(p, role);
        const isSel = picked && picked.zone === 'lineup' && picked.idx === slot;
        const sub = isSel ? 'VYBRANÝ' : (fit.warn ? '! ' + esc(p.pos) : (p && p.age ? esc(p.age) + ' r.' : '—'));
        html +=
          '<div class="u-card' + (isSel ? ' sel' : '') + (fit.warn ? ' warn' : '') + '" onclick="pickSwap(\'lineup\',' + slot + ')">' +
            '<div class="u-top"><span class="u-pos">' + esc(role) + '</span><span class="u-ovr' + (fit.warn ? ' warn' : '') + '">' + (p ? esc(fit.val) : '-') + '</span></div>' +
            '<div class="u-name">' + (p ? esc(shortName(p.name)) : 'Voľné') + '</div>' +
            '<div class="u-sub' + (isSel || fit.warn ? ' warn' : '') + '">' + sub + '</div>' +
          '</div>';
      }
      html += '</div>';
    });
    pitch.innerHTML = html;

    const bList = [];
    const rList = [];
    order.forEach((pid, i) => {
      const pl = state.players.find(x => String(x.id) === String(pid));
      if (!pl) return;
      if (i < 7) bList.push(rowHtml(pl, 'bench', i));
      else rList.push(rowHtml(pl, 'reserves', i));
    });

    benchEl.innerHTML = bList.join('') || "<p class='muted'>Striedačka je prázdna.</p>";
    resEl.innerHTML = rList.join('') || "<p class='muted'>Rezervný tím je prázdny.</p>";
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupMenu);
  else setupMenu();
})();
