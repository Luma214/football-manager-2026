/* FOOTBALL MANAGER 2026/27 – UPDATE 7 (upgrade7.js)
   V index.html nechaj (v tomto poradí):  upgrade.js, upgrade2.js, upgrade5.js, upgrade6.js, upgrade7.js

   NOVÉ:  dynamický prestupový rozpočet a mzdový limit od vedenia • reálne príjmy (vstupenky podľa kapacity a ceny,
          sponzori s ponukami, merch, TV peniaze, bonusy) • štadión, tréningové a zdravotné centrum • bankové pôžičky •
          percento z ďalšieho predaja mladých hráčov • prestupy medzi cudzími klubmi • NOVINY SVETA (prestupy, pohár,
          Európsky pohár, séria výhier, strelci, prekvapenia) • náhľad súpera pred zápasom • grafy a história kariéry.
*/
(function () {
  'use strict';

  if (!window.FM5 || !window.FM5.core || typeof window.FM5.registerExt !== 'function') {
    console.error('upgrade7.js: najprv musí byť načítaný upgrade5.js (nová verzia).');
    return;
  }

  const C = window.FM5.core;
  const num = C.num, clamp = C.clamp, esc = C.esc, money = C.money;

  // ---------- STAV UPDATU 7 ----------

  function fresh() {
    return {
      v: 1,
      init: false,
      season: 0,
      T: 0,                    // prestupový rozpočet (od vedenia)
      reqLock: 0,              // deň (abs.), do ktorého vedenie nepočúva
      pop: 50,                 // obľúbenosť klubu 0..100
      cap: 30000,              // kapacita štadióna
      ticket: 3,               // cena lístkov 1..5
      ticketBase: 30,          // základná cena (€)
      fac: { train: 1, med: 1 },
      build: [],               // [{ kind, to, done }] stavby (done = absolútny deň dokončenia)
      sponsors: { main: null, kit: null, stadium: null },
      offers: { season: 0, main: [], kit: [], stadium: [] },
      loans: [],               // [{ id, principal, left, rate, years, rounds }]
      ban: false,              // zákaz prestupov kvôli nesplátkam
      ledger: {},              // sezóna -> prehľad príjmov a výdavkov
      hist: [],                // body pre grafy
      sellOn: {},              // id -> { pct, club }
      news: [],                // noviny
      rec: { fee: 0, name: '', s: 0 },
      streak: {},              // klub -> { w, l, u, form: [] }
      lastLeader: '',
      lastEuro: 0,
      lastEuroSeason: 0,
      aiCount: {},             // sezóna|okno -> počet prestupov
      seasons: [],             // história kariéry
      att: { last: 0, fill: 0, sold: 0 },
      msgAt: 0,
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
  function st() { try { return state; } catch (e) { return null; } }
  function me() { return C.me(); }
  function pool() { return C.pool(); }
  function find(id) { return C.find(id); }
  function pid(p) { return String(p.id); }
  function save() { C.save(); }
  function r50(v) { return Math.round(num(v) / 50000) * 50000; }
  function r10(v) { return Math.round(num(v) / 10000) * 10000; }
  function dayAbs() { return C.dayAbs(); }
  function toast(t) { C.toast(t); }
  function fm(v) { return money(Math.round(num(v))); }
  function u6s() { try { return window.u6Debug && window.u6Debug.S ? window.u6Debug.S() : null; } catch (e) { return null; } }

  const LG = { 'Premier League': 1, 'La Liga': 0.85, 'Serie A': 0.75, 'Bundesliga': 0.8, 'Ligue 1': 0.6 };
  function lgMul(league) { return LG[league] || 0.6; }
  const LG2 = { 'Championship': 0.4, 'La Liga 2': 0.3, 'Serie B': 0.25, 'Bundesliga 2': 0.3, 'Ligue 2': 0.2 };
  function lgScale() { const l = C.league(); return LG2[l] ? LG2[l] : 0.7 + 0.3 * lgMul(l); }

  function rounds() { return Math.max(1, num(C.scheduleLen()) || 38); }
  function homeRounds() { return Math.max(1, Math.round(rounds() / 2)); }

  function ledger() {
    const k = C.season();
    if (!S.ledger[k]) S.ledger[k] = { tickets: 0, sponsors: 0, merch: 0, tv: 0, bonus: 0, upkeep: 0, interest: 0, facilities: 0, signIn: 0, sold: 0, att: 0, homes: 0 };
    return S.ledger[k];
  }

  // ---------- EKONOMIKA KLUBU ----------

  function leagueStrengths() {
    return C.standingsClubs().map(function (c) { return { c: c, s: C.strength(c) }; }).sort(function (a, b) { return b.s - a.s; });
  }

  function basePop() {
    const L = leagueStrengths();
    const i = L.findIndex(function (x) { return x.c === me(); });
    const n = Math.max(2, L.length);
    const pct = i < 0 ? 0.5 : (n - 1 - i) / (n - 1);
    return clamp(Math.round((32 + 58 * pct) * (0.82 + 0.18 * lgMul(C.league()))), 18, 95);
  }

  // sezónny „potenciál príjmov“ klubu
  function revenue() {
    const t = clamp(S.pop, 10, 100) / 100;
    return Math.round((14e6 + 78e6 * Math.pow(t, 1.4)) * lgScale());
  }

  function wageBill() { try { return num(C.wageBill()); } catch (e) { return 0; } }
  function wageCap() {
    const trust = clamp(C.trust(), 0, 100);
    return Math.max(wageBill() * 1.06, revenue() * (0.38 + 0.12 * trust / 100));
  }
  function upkeepYear() { return S.cap * 90 + (S.fac.train + S.fac.med) * 350000; }

  function stars() {
    return C.myRoster().filter(function (p) { return num(p.ovr) >= 80; }).length;
  }

  function allowance() {
    const R = revenue();
    const surplus = Math.max(0, R - wageBill() - upkeepYear());
    const share = 0.32 + 0.38 * clamp(C.trust(), 0, 100) / 100;
    return r50(surplus * share);
  }

  function totalDebt() { return S.loans.reduce(function (s, l) { return s + num(l.left); }, 0); }
  function maxDebt() { return Math.max(0, Math.round(revenue() * 0.6 - totalDebt())); }

  // ---------- INICIALIZÁCIA ----------

  function lazyInit() {
    if (!C.hasState()) return false;
    if (!S.init) {
      S.init = true;
      S.season = C.season();
      S.pop = basePop();
      S.cap = Math.round((12000 + S.pop * 480) / 1000) * 1000;
      const R = revenue();
      S.ticketBase = Math.max(12, Math.round(0.32 * R / (homeRounds() * S.cap * 0.85)));
      S.T = Math.min(num(C.budget()), r50(R * 0.5));
      genOffers();
      autoSponsors(true);
    }
    if (S.offers.season !== C.season()) genOffers();
    return true;
  }

  // ---------- SPONZORI ----------

  const SP_NAMES = {
    main: ['SkyWay Airlines', 'NovaBank', 'Altis Energy', 'Meridian Telecom', 'Orion Motors', 'Helix Pharma', 'TerraCom', 'Nordic Steel', 'Aurum Group', 'Zenit Mobile'],
    kit: ['Strike', 'Aerosport', 'Vektor', 'Kinetic', 'Apex Athletics', 'Dynamo Wear', 'Prime Kit'],
    stadium: ['Arena', 'Park', 'Stadium', 'Dome']
  };
  const SP_SHARE = { main: 0.22, kit: 0.07, stadium: 0.08 };
  const SP_SLOT = { main: 'Hlavný sponzor (dres)', kit: 'Dodávateľ výstroja', stadium: 'Názov štadióna' };

  function genOffers() {
    const R = revenue();
    S.offers = { season: C.season(), main: [], kit: [], stadium: [] };
    ['main', 'kit', 'stadium'].forEach(function (slot) {
      if (S.sponsors[slot]) return;
      if (slot === 'stadium' && (S.cap < 25000 || S.pop < 45)) return;
      const names = SP_NAMES[slot];
      const variants = [{ y: 1, m: 1.12 }, { y: 3, m: 1.0 }, { y: 5, m: 0.9 }];
      variants.forEach(function (v, i) {
        const seed = 'sp|' + slot + '|' + C.season() + '|' + i + '|' + me();
        const yearly = r50(R * SP_SHARE[slot] * v.m * (0.92 + 0.16 * rnd(seed)));
        const nm = names[Math.floor(rnd(seed + 'n') * names.length) % names.length];
        S.offers[slot].push({
          name: slot === 'stadium' ? (SP_NAMES.main[Math.floor(rnd(seed + 'k') * SP_NAMES.main.length)] + ' ' + nm) : nm,
          yearly: yearly, years: v.y, winB: r10(yearly / 38 * (0.5 + 0.9 * rnd(seed + 'w'))), titleB: r50(yearly * (0.15 + 0.2 * rnd(seed + 't')))
        });
      });
    });
  }

  function takeSponsor(slot, idx, auto) {
    const o = S.offers[slot] && S.offers[slot][idx];
    if (!o || S.sponsors[slot]) return;
    S.sponsors[slot] = { name: o.name, yearly: o.yearly, years: o.years, end: C.season() + o.years - 1, winB: o.winB, titleB: o.titleB };
    S.offers[slot] = [];
    pushStory('money', (auto ? 'Vedenie podpísalo sponzora: ' : 'Nový sponzor: ') + o.name, o.name + ' bude ' + SP_SLOT[slot].toLowerCase() + ' klubu ' + me() + ' ' + o.years + ' ' + (o.years === 1 ? 'rok' : o.years < 5 ? 'roky' : 'rokov') + ' za ' + fm(o.yearly) + ' ročne.', 3, me(), true);
    save();
  }

  function autoSponsors(force) {
    ['main', 'kit', 'stadium'].forEach(function (slot) {
      if (!S.sponsors[slot] && S.offers[slot] && S.offers[slot].length && (force || C.roundIdx() >= 3)) takeSponsor(slot, 1, true);
    });
  }

  window.u7TakeSponsor = function (slot, idx) { takeSponsor(slot, idx, false); drawPanel(); };

  // ---------- STAVBY A ZARIADENIA ----------

  const TRAIN_COST = [0, 0, 12e6, 25e6, 45e6, 75e6];
  const MED_COST = [0, 0, 8e6, 18e6, 32e6, 55e6];
  function seatCost() { return Math.round(9e6 + S.cap * 150); }
  function building(kind) { return S.build.find(function (b) { return b.kind === kind; }); }

  window.u7Upgrade = function (kind) {
    if (!lazyInit()) return;
    if (building(kind)) { toast('Táto stavba už prebieha.'); return; }
    let cost = 0, days = 0, label = '';
    if (kind === 'train') {
      if (S.fac.train >= 5) return;
      cost = TRAIN_COST[S.fac.train + 1]; days = 70; label = 'Tréningové centrum ' + (S.fac.train + 1);
    } else if (kind === 'med') {
      if (S.fac.med >= 5) return;
      cost = MED_COST[S.fac.med + 1]; days = 60; label = 'Zdravotné centrum ' + (S.fac.med + 1);
    } else if (kind === 'seats') {
      if (S.cap >= 90000) return;
      cost = seatCost(); days = 150; label = 'Rozšírenie štadióna o 5 000 miest';
    } else return;
    if (C.budget() < cost + 1000000) { toast('Na stavbu (' + fm(cost) + ') nemáš dosť peňazí.'); return; }
    C.change(-cost);
    ledger().facilities += cost;
    S.build.push({ kind: kind, cost: cost, done: dayAbs() + days, label: label });
    pushStory('club', 'Začala stavba: ' + label, 'Klub investuje ' + fm(cost) + '. Dokončenie za ' + days + ' dní.', 2, me(), true);
    save(); C.redraw(); drawPanel();
  };

  function buildTick() {
    const left = [];
    S.build.forEach(function (b) {
      if (dayAbs() < b.done) { left.push(b); return; }
      if (b.kind === 'train') S.fac.train = Math.min(5, S.fac.train + 1);
      else if (b.kind === 'med') S.fac.med = Math.min(5, S.fac.med + 1);
      else if (b.kind === 'seats') S.cap += 5000;
      pushStory('club', 'Hotovo: ' + b.label, 'Stavba je dokončená a slúži klubu.', 3, me(), true);
    });
    S.build = left;
  }

  // ---------- PRÍJMY A VÝDAVKY (každé kolo) ----------

  function myForm() { return (S.streak[me()] && S.streak[me()].form) || []; }

  function attendance(kind) {
    const f = myForm();
    const formV = f.length ? f.reduce(function (s, r) { return s + (r === 'W' ? 1 : r === 'D' ? 0.4 : -0.4); }, 0) / f.length : 0;
    const priceMul = [0, 0.7, 0.85, 1, 1.2, 1.45][S.ticket];
    let fill = 0.5 + 0.38 * S.pop / 100 + 0.08 * formV - 0.42 * (priceMul - 1) + (stars() >= 3 ? 0.03 : 0);
    if (kind === 'cup') fill -= 0.05;
    fill = clamp(fill, 0.3, 1);
    return { n: Math.round(S.cap * fill), fill: fill, price: S.ticketBase * priceMul * (kind === 'cup' ? 0.85 : 1) };
  }

  function ticketsFor(kind) {
    const a = attendance(kind);
    return { income: Math.round(a.n * a.price), a: a };
  }

  function gateAdj(kind, gate) {
    if (!lazyInit()) return 0;
    const t = ticketsFor(kind);
    S.att = { last: t.a.n, fill: t.a.fill, sold: S.att.sold };
    const L = ledger();
    L.tickets += t.income;
    L.att += t.a.n; L.homes += 1;
    if (t.a.fill > 0.97) {
      S.att.sold = num(S.att.sold) + 1;
      if (S.att.sold === 6) pushStory('club', 'Štadión je pravidelne vypredaný', 'Fanúšikovia lámu rekordy. Zváž rozšírenie kapacity alebo vyššie ceny lístkov.', 2, me(), true);
    } else S.att.sold = 0;
    return t.income - gate;
  }

  function sponsorYear() {
    return ['main', 'kit', 'stadium'].reduce(function (s, k) { return s + (S.sponsors[k] ? num(S.sponsors[k].yearly) : 0); }, 0);
  }

  function weekly(ctx) {
    if (!lazyInit() || !ctx) return;
    buildTick();
    if (ctx.kind !== 'league') return;
    const rr = rounds();
    const L = ledger();
    // sponzori
    const sp = Math.round(sponsorYear() / rr);
    if (sp > 0) { L.sponsors += C.change(sp); }
    // merch
    const sf = clamp(0.55 + 0.18 * stars() + 0.35 * S.pop / 100, 0.4, 1.6);
    const mer = Math.round(0.08 * revenue() / rr * sf);
    L.merch += C.change(mer);
    // prevádzka
    const up = Math.round(upkeepYear() / rr);
    L.upkeep += -C.change(-up);
    // pôžičky
    let missed = false;
    S.loans.forEach(function (l) {
      const interest = Math.round(l.left * l.rate / rr);
      const principal = Math.min(l.left, Math.round(l.principal / (l.years * rr)));
      const due = interest + principal;
      if (C.budget() >= due) {
        C.change(-due);
        l.left = Math.max(0, l.left - principal);
        L.interest += interest;
      } else missed = true;
    });
    S.loans = S.loans.filter(function (l) { return l.left > 1000; });
    if (missed && !S.ban) {
      S.ban = true;
      C.addTrust(-4);
      pushStory('money', 'Klub nezvláda splátky', 'Banka upozorňuje ' + me() + ' na meškajúce splátky. Vedenie zakázalo prestupy, kým sa dlh nevyrovná.', 6, me(), true);
    } else if (!missed && S.ban) {
      S.ban = false;
      pushStory('money', 'Splátky opäť v poriadku', 'Zákaz prestupov bol zrušený.', 2, me(), true);
    }
  }

  // ---------- PRESTUPOVÝ ROZPOČET ----------

  function guard(cost, kind, info) {
    if (!lazyInit()) return '';
    if (S.ban && kind !== 'offer') return 'Vedenie zakázalo prestupy kvôli nesplateným splátkam pôžičky.';
    if (cost > S.T + 1) return 'Prestupový rozpočet (' + fm(S.T) + ') nestačí na ' + fm(cost) + '. V paneli Svet → Financie môžeš požiadať vedenie o navýšenie.';
    if (info && num(info.wage) > 0 && (kind === 'sign' || kind === 'loan')) {
      const cap = wageCap();
      const ow = info.player && info.player.club === me() ? 0 : 0;
      if (wageBill() + num(info.wage) - ow > cap) return 'Prekročil by si mzdový limit klubu (' + fm(cap) + ' ročne). Odpredaj niekoho s vysokým platom alebo zlepši výsledky.';
    }
    return '';
  }

  function spent(cost, kind) {
    S.T = Math.max(0, S.T - num(cost));
    ledger().signIn += num(cost);
  }

  function earned(amount, kind, p) {
    const a = num(amount);
    if (kind === 'sale') {
      S.T += Math.round(a * 0.75);
      ledger().sold += a;
      if (p && num(p.age) && num(p.age) <= 23 && num(p.potential) >= 74 && a > 0) {
        const pct = [0.1, 0.15, 0.2][Math.floor(rnd('so|' + pid(p) + '|' + C.season()) * 3)];
        S.sellOn[pid(p)] = { pct: pct, club: '' };
        pushStory('transfer', 'Doložka o ďalšom predaji: ' + p.name, 'Klub si pri predaji vyjednal ' + Math.round(pct * 100) + ' % z budúceho predaja hráča.', 2, me(), true);
      }
    } else if (kind === 'loanfee') S.T += Math.round(a * 0.5);
  }

  window.u7RequestBudget = function () {
    if (!lazyInit()) return;
    if (dayAbs() < S.reqLock) { toast('Vedenie sa ešte nechce baviť o ďalších peniazoch (' + (S.reqLock - dayAbs()) + ' dní).'); return; }
    const room = Math.max(0, num(C.budget()) - S.T);
    if (room < 1000000) { toast('V klube nie je dosť voľných peňazí.'); return; }
    const chance = clamp(0.25 + 0.7 * C.trust() / 100, 0.1, 0.95);
    const ok = rnd('req|' + dayAbs() + '|' + C.season()) < chance;
    S.reqLock = dayAbs() + 30;
    if (ok) {
      const add = r50(Math.min(room, Math.max(5e6, revenue() * 0.18)));
      S.T += add;
      C.addTrust(-4);
      toast('Vedenie schválilo +' + fm(add) + ' (dôvera -4 %).');
      pushStory('money', 'Vedenie navýšilo prestupový rozpočet', me() + ' dostáva dodatočných ' + fm(add) + ' na hráčov.', 3, me(), true);
    } else {
      C.addTrust(-2);
      toast('Vedenie žiadosť zamietlo (dôvera -2 %).');
    }
    save(); drawPanel();
  };

  window.u7SetTicket = function (v) { S.ticket = clamp(Math.round(num(v)), 1, 5); save(); drawPanel(); };

  // ---------- BANKOVÁ PÔŽIČKA ----------

  window.u7TakeLoan = function (amount, years) {
    if (!lazyInit()) return;
    amount = Math.round(num(amount)); years = clamp(Math.round(num(years)) || 1, 1, 5);
    if (amount < 1e6) { toast('Minimálna pôžička je 1 mil. €.'); return; }
    if (amount > maxDebt()) { toast('Banka ti požičia najviac ' + fm(maxDebt()) + '.'); return; }
    const rate = Number((0.045 + 0.03 * (1 - C.trust() / 100) + 0.008 * years).toFixed(4));
    S.loans.push({ id: 'l' + (S.seq++), principal: amount, left: amount, rate: rate, years: years });
    C.change(amount);
    S.T += amount;
    pushStory('money', 'Klub si vzal pôžičku ' + fm(amount), me() + ' ide do dlhu: ' + years + ' r., úrok ' + (rate * 100).toFixed(1) + ' % ročne.', 3, me(), true);
    save(); C.redraw(); drawPanel();
  };

  window.u7RepayLoan = function (id) {
    const l = S.loans.find(function (x) { return x.id === id; });
    if (!l) return;
    const pay = Math.min(l.left, num(C.budget()));
    if (pay < 1e6 && pay < l.left) { toast('Na splatenie nemáš dosť peňazí.'); return; }
    C.change(-pay);
    l.left -= pay;
    S.loans = S.loans.filter(function (x) { return x.left > 1000; });
    toast('Splatené ' + fm(pay) + '.');
    save(); C.redraw(); drawPanel();
  };

  // ---------- NOVINY ----------

  const KINDS = { transfer: 'Prestupy', league: 'Liga', cup: 'Poháre', euro: 'Európa', award: 'Ocenenia', form: 'Forma', club: 'Klub', money: 'Financie', my: 'Môj tím', record: 'Rekordy' };

  function pushStory(kind, head, body, weight, club, mine) {
    S.news.unshift({ id: S.seq++, s: C.season(), d: C.day(), a: dayAbs(), k: mine && kind !== 'transfer' ? (kind === 'club' || kind === 'money' || kind === 'cup' || kind === 'league' || kind === 'euro' || kind === 'award' ? kind : 'my') : kind, h: String(head), b: String(body || ''), w: num(weight) || 1, c: club || '', m: mine ? 1 : 0 });
    if (S.news.length > 400) S.news.length = 400;
  }

  // zrkadlo správ hry do novín (iba zaujímavé)
  const origNews = C.news;
  C.news = function (type, text) {
    origNews.apply(this, arguments);
    try {
      if (!S.init) return;
      if (['transfer', 'board', 'contract', 'finance'].indexOf(type) >= 0 && !/^Sezóna .* skončila/.test(text)) {
        S.news.unshift({ id: S.seq++, s: C.season(), d: C.day(), a: dayAbs(), k: type === 'transfer' ? 'my' : type === 'finance' || type === 'board' ? 'money' : 'my', h: String(text), b: '', w: 1, c: me(), m: 1, mirror: 1 });
        if (S.news.length > 400) S.news.length = 400;
      }
    } catch (e) {}
  };

  function table() { try { return C.table(); } catch (e) { return []; } }
  function rankOf(club) { const t = table(); const i = t.findIndex(function (r) { return r.club === club; }); return i < 0 ? 0 : i + 1; }
  function short(c) { return String(c || ''); }

  // ---------- SÉRIE A FORMA KLUBOV ----------

  function trackResult(club, res) {
    const o = S.streak[club] || (S.streak[club] = { w: 0, l: 0, u: 0, form: [] });
    if (res === 'W') { o.w += 1; o.l = 0; o.u += 1; }
    else if (res === 'D') { o.w = 0; o.l = 0; o.u += 1; }
    else { o.w = 0; o.l += 1; o.u = 0; }
    o.form.push(res);
    if (o.form.length > 5) o.form.shift();
    return o;
  }

  function onRound(ctx) {
    if (!lazyInit() || !ctx) return;
    if (ctx.kind === 'league') leagueRound(ctx);
    else if (ctx.kind === 'cup') cupRound(ctx);
  }

  function leagueRound(ctx) {
    const res = ctx.results || [];
    const roundNo = num(ctx.roundIdx);
    const strong = function (c) { return C.strength(c); };
    res.forEach(function (r) {
      const h = r.hg > r.ag ? 'W' : r.hg < r.ag ? 'L' : 'D';
      const hs = trackResult(r.home, h);
      const as = trackResult(r.away, h === 'W' ? 'L' : h === 'L' ? 'W' : 'D');
      [[r.home, hs], [r.away, as]].forEach(function (x) {
        const club = x[0], o = x[1];
        const mine = club === me();
        if (o.w === 5 || o.w === 8 || o.w === 12) pushStory('form', club + ' má už ' + o.w + ' výhier v rade', 'Séria pokračuje. ' + club + ' je horúci kandidát na úspech.', mine ? 4 : 3 + o.w * 0.2, club, mine);
        else if (o.u === 10 || o.u === 15 || o.u === 20) pushStory('form', club + ' sa nevie poraziť: ' + o.u + ' zápasov bez prehry', 'Nepremožiteľná séria trvá.', mine ? 4 : 4, club, mine);
        else if (o.l === 5) pushStory('form', club + ' prehral už ' + o.l + 'x v rade', 'Tréner je pod tlakom. Čo sa deje v kabíne?', mine ? 4 : 3, club, mine);
      });
      const mg = Math.abs(r.hg - r.ag);
      if (mg >= 4) {
        const w = r.hg > r.ag ? r.home : r.away, l = r.hg > r.ag ? r.away : r.home;
        pushStory('league', w + ' deklasoval ' + l + ' ' + Math.max(r.hg, r.ag) + ':' + Math.min(r.hg, r.ag), 'Zápas ' + roundNo + '. kola skončil jednoznačne. ' + l + ' si z ihriska odnáša hlbokú prehru.', 3 + mg * 0.4, w, w === me() || l === me());
      } else if (r.hg + r.ag >= 6) {
        pushStory('league', 'Gólová prestrelka: ' + r.home + ' ' + r.hg + ':' + r.ag + ' ' + r.away, 'Fanúšikovia v hľadisku videli ' + (r.hg + r.ag) + ' gólov.', 3.2, r.home, r.home === me() || r.away === me());
      } else if (r.hg !== r.ag) {
        const w = r.hg > r.ag ? r.home : r.away, l = r.hg > r.ag ? r.away : r.home;
        const dr = rankOf(w) - rankOf(l);
        if (dr >= 10 && rankOf(l) <= 6) pushStory('league', 'Šok: ' + w + ' zdolal favorita ' + l + ' ' + Math.max(r.hg, r.ag) + ':' + Math.min(r.hg, r.ag), w + ' (' + rankOf(w) + '. miesto) porazil ' + l + ' (' + rankOf(l) + '. miesto).', 4.5, w, w === me() || l === me());
      }
      if (r.mine) {
        const my = r.home === me() ? r.hg : r.ag, op = r.home === me() ? r.ag : r.hg, opn = r.home === me() ? r.away : r.home;
        const word = my > op ? 'Víťazstvo' : my < op ? 'Prehra' : 'Remíza';
        pushStory('my', word + ' v ' + roundNo + '. kole: ' + r.home + ' ' + r.hg + ':' + r.ag + ' ' + r.away, 'Tvoj tím je teraz na ' + rankOf(me()) + '. mieste.', 1.4, me(), true);
        S.myLast = { opp: opn, my: my, op: op };
      }
    });
    // líder tabuľky
    const t = table();
    if (t.length) {
      const lead = t[0].club;
      if (S.lastLeader && lead !== S.lastLeader && roundNo >= 3) {
        pushStory('league', lead + ' preskočil ' + S.lastLeader + ' a vedie tabuľku', 'Zmena na čele po ' + roundNo + '. kole: ' + lead + ' ' + t[0].pts + ' b., ' + S.lastLeader + ' ' + ((t.find(function (r) { return r.club === S.lastLeader; }) || {}).pts || 0) + ' b.', 5, lead, lead === me());
      }
      S.lastLeader = lead;
    }
    // strelci
    if (roundNo > 0 && roundNo % 5 === 0) {
      const lg = C.league();
      const top = pool().filter(function (p) { return p.league === lg && num(p.goals) > 0 && p.club !== C.FREE; }).sort(function (a, b) { return num(b.goals) - num(a.goals); }).slice(0, 3);
      if (top.length) pushStory('league', 'Strelecký rebríček po ' + roundNo + '. kole', top.map(function (p, i) { return (i + 1) + '. ' + p.name + ' (' + p.club + ') – ' + p.goals + ' gólov'; }).join('; '), 3.5, top[0].club, top.some(function (p) { return p.club === me(); }));
    }
    // body pre grafy
    S.hist.push({ s: C.season(), r: roundNo, pos: rankOf(me()), pts: ((table().find(function (r) { return r.club === me(); })) || {}).pts || 0, cash: Math.round(num(C.budget())), T: Math.round(S.T) });
    if (S.hist.length > 320) S.hist.splice(0, S.hist.length - 320);
  }

  function cupRound(ctx) {
    (ctx.ties || []).forEach(function (t) {
      if (!t.w) return;
      const loser = t.w === t.a ? t.b : t.a;
      const mine = t.a === me() || t.b === me();
      const final = ctx.name && /Finále/i.test(ctx.name) && !/Semi/i.test(ctx.name);
      const score = t.hg + ':' + t.ag + (t.pen ? ' (pen. ' + t.pen.a + ':' + t.pen.b + ')' : '');
      if (final) pushStory('cup', t.w + ' vyhral pohár!', 'Finále: ' + t.a + ' ' + score + ' ' + t.b + '.', 8, t.w, mine);
      else {
        const diff = C.strength(loser) - C.strength(t.w);
        if (diff >= 2.5 || mine || /Semi|Štvrť/i.test(ctx.name || '')) {
          pushStory('cup', (diff >= 2.5 ? 'Prekvapenie v pohári: ' : 'Pohár – ' + (ctx.name || '') + ': ') + t.w + ' vyradil ' + loser, t.a + ' ' + score + ' ' + t.b + '. Postupuje ' + t.w + '.', 3 + Math.max(0, diff) * 0.5 + (final ? 4 : 0), t.w, mine);
        }
      }
    });
  }

  // Európsky pohár (Update 6) – novinky podľa postupu kôl
  function euroNews() {
    const u = u6s();
    if (!u || !u.euro || !u.euro.comp) return;
    const E = u.euro;
    if (S.lastEuroSeason !== E.season) { S.lastEuroSeason = E.season; S.lastEuro = 0; }
    if (E.idx <= S.lastEuro) return;
    for (let k = S.lastEuro; k < E.idx; k++) {
      const rd = E.comp.rounds[k];
      if (!rd) continue;
      const names = ['1. kolo', 'Osemfinále', 'Štvrťfinále', 'Semifinále', 'Finále'];
      const nm = names[k] || ('Kolo ' + (k + 1));
      const fin = k === E.comp.rounds.length - 1 && E.comp.winner;
      rd.ties.forEach(function (t) {
        const w = t.hg > t.ag ? t.a : t.hg < t.ag ? t.b : (t.pen ? (t.pen.a > t.pen.b ? t.a : t.b) : t.a);
        const l = w === t.a ? t.b : t.a;
        const mine = t.a === me() || t.b === me();
        const diff = C.strength(l) - C.strength(w);
        if (fin || mine || diff >= 3 || k >= 3) pushStory('cup', (fin ? 'Európsky pohár: ' + w + ' je víťaz!' : 'Európsky pohár (' + nm + '): ' + w + ' postúpil'), t.a + ' ' + t.hg + ':' + t.ag + ' ' + t.b + (t.pen ? ' (pen. ' + t.pen.a + ':' + t.pen.b + ')' : '') + '. ' + (diff >= 3 ? 'Veľké prekvapenie.' : ''), fin ? 9 : 3.5 + k * 0.6, w, mine);
      });
    }
    S.lastEuro = E.idx;
  }

  // ---------- PRESTUPY MEDZI CUDZÍMI KLUBMI ----------

  function allClubs() {
    const map = {};
    pool().forEach(function (p) {
      if (!p || !p.club || p.club === C.FREE || p.club === 'Akadémia' || p.club === 'Ukončili kariéru') return;
      if (p.league && !map[p.club]) map[p.club] = p.league;
    });
    return map;
  }

  function clubNeg(id) {
    const u = u6s();
    return !!(u && u.neg && u.neg[String(id)] && (u.neg[String(id)].stage === 'club' || u.neg[String(id)].stage === 'player'));
  }

  function weighted(list, weightFn, seed) {
    let tot = 0;
    const ws = list.map(function (x) { const w = Math.max(0, weightFn(x)); tot += w; return w; });
    if (tot <= 0) return null;
    let r = rnd(seed) * tot;
    for (let i = 0; i < list.length; i++) { r -= ws[i]; if (r <= 0) return list[i]; }
    return list[list.length - 1];
  }

  function aiTransfer(seed) {
    const map = allClubs();
    const names = Object.keys(map).filter(function (c) { return c !== me(); });
    if (names.length < 6) return false;
    const rosters = {};
    const ros = function (c) { return rosters[c] || (rosters[c] = C.clubRoster(c).filter(function (p) { return p.club === c; })); };
    const sellers = names.filter(function (c) { return ros(c).length >= 21; });
    const seller = sellers[Math.floor(rnd(seed + 'S') * sellers.length)];
    if (!seller) return false;
    const R = ros(seller).slice().sort(function (a, b) { return num(b.ovr) - num(a.ovr); });
    const cand = R.filter(function (p, i) { return i >= 2 && !p.loanedFrom && !clubNeg(p.id) && num(p.ovr) >= 58 && p.transferStatus !== 'loan'; });
    const p = weighted(cand, function (x) { return Math.pow(Math.max(1, num(x.ovr) - 50), 2); }, seed + 'P');
    if (!p) return false;
    // kupujúci: najlepšie sedí zo 7 náhodných klubov
    let best = null, bs = -99;
    for (let i = 0; i < 7; i++) {
      const b = names[Math.floor(rnd(seed + 'B' + i) * names.length)];
      if (!b || b === seller || ros(b).length >= 30) continue;
      const st1 = C.strength(b);
      const sc = (num(p.ovr) - st1 + 3) - Math.abs(num(p.ovr) - st1 - 2) * 0.3 + rnd(seed + 'x' + i) * 2;
      if (num(p.ovr) < st1 - 7) continue;
      if (window.FM8 && window.FM8.aiOk && !window.FM8.aiOk(p, seller, b, ros(b))) continue;
      const sc2 = sc + (window.FM8 && window.FM8.aiNeed ? window.FM8.aiNeed(p, ros(b)) : 0);
      if (sc2 > bs) { bs = sc2; best = b; }
    }
    if (!best) return false;
    const price = Math.max(100000, r50(num(p.price) * (0.85 + 0.4 * rnd(seed + 'F'))));
    const fromL = p.league;
    p.club = best;
    p.league = map[best] || p.league;
    p.transferStatus = 'none';
    p.loanedFrom = undefined; p.loanedTo = undefined; delete p.loanedFrom; delete p.loanedTo;
    C.invalidate();
    // doložka o ďalšom predaji
    const so = S.sellOn[pid(p)];
    if (so) {
      const cut = Math.round(price * so.pct);
      C.change(cut);
      S.T += Math.round(cut * 0.75);
      ledger().sold += cut;
      pushStory('transfer', 'Doložka zabrala: dostávaš ' + fm(cut), p.name + ' prestúpil do ' + best + ' za ' + fm(price) + ', tvoj podiel je ' + Math.round(so.pct * 100) + ' %.', 4, me(), true);
      delete S.sellOn[pid(p)];
    }
    const big = price >= 40e6 || num(p.ovr) >= 85;
    let rec = '';
    if (price > S.rec.fee) { rec = price > 30e6 ? ' Je to rekordný prestup tejto hry!' : ''; if (price > 30e6) { S.rec = { fee: price, name: p.name, s: C.season() }; } }
    pushStory('transfer', (big ? 'PRESTUP: ' : '') + p.name + ' (' + p.ovr + ') mení dres: ' + seller + ' → ' + best, 'Cena ' + fm(price) + (fromL !== p.league ? ' • medzi ligami (' + fromL + ' → ' + p.league + ')' : '') + '. ' + (num(p.age) ? num(p.age) + ' r., ' : '') + String(p.pos || '') + '.' + rec, big ? 7 : 2.5 + (price / 20e6), best, false);
    return true;
  }

  function aiFreeAgent(seed) {
    const free = pool().filter(function (p) { return p.club === C.FREE && num(p.ovr) >= 63; }).sort(function (a, b) { return num(b.ovr) - num(a.ovr); });
    if (!free.length) return false;
    const p = free[Math.floor(rnd(seed + 'f') * Math.min(free.length, 8))];
    const map = allClubs();
    const names = Object.keys(map).filter(function (c) { return c !== me(); });
    let best = null, bs = 99;
    for (let i = 0; i < 6; i++) {
      const c = names[Math.floor(rnd(seed + 'fc' + i) * names.length)];
      if (!c || C.clubRoster(c).filter(function (q) { return q.club === c; }).length >= 29) continue;
      const gap = Math.abs(C.strength(c) - num(p.ovr));
      if (gap < bs) { bs = gap; best = c; }
    }
    if (!best) return false;
    p.club = best; p.league = map[best] || p.league; p.transferStatus = 'none';
    C.invalidate();
    pushStory('transfer', p.name + ' (' + p.ovr + ') podpísal u ' + best + ' ako voľný hráč', 'Bez odstupného sa upísal ' + best + '.', 2.2, best, false);
    return true;
  }

  function aiTick() {
    if (!C.windowOpen()) return;
    const key = C.season() + '|' + (C.roundIdx() < 3 ? 's' : 'w');
    const done = num(S.aiCount[key]);
    if (done >= 70) return;
    const day = dayAbs();
    const n = Math.floor(rnd("aiN|" + day) * 5.2);
    for (let i = 0; i < n; i++) {
      const seed = 'ai|' + day + '|' + i + '|' + me();
      let ok = false;
      try { ok = rnd(seed + 'k') < 0.22 ? aiFreeAgent(seed) : aiTransfer(seed); } catch (e) { console.error(e); }
      if (ok) S.aiCount[key] = num(S.aiCount[key]) + 1;
    }
  }

  // ---------- HÁČIKY: ZÁPAS, DEŇ, SEZÓNA ----------

  function onMatchEnd(ctx) {
    if (!lazyInit() || !ctx) return;
    const res = ctx.res;
    const k = res === 'W' ? 0.14 : res === 'L' ? -0.1 : 0.02;
    S.pop = clamp(S.pop + k, 10, 99);
    if (res === 'W') {
      let b = 0;
      ['main', 'kit', 'stadium'].forEach(function (s) { if (S.sponsors[s]) b += num(S.sponsors[s].winB); });
      if (b > 0) { ledger().bonus += C.change(b); }
    }
  }

  function onDay(ctx) {
    if (!lazyInit()) return '';
    try { buildTick(); } catch (e) { console.error(e); }
    try { aiTick(); } catch (e) { console.error(e); }
    try { euroNews(); } catch (e) { console.error(e); }
    try { autoSponsors(false); } catch (e) { console.error(e); }
    if (ctx && ctx.kind === 'Zápas') {
      try {
        const pv = preview();
        if (pv && pv.opp) pushStory('my', 'Náhľad zápasu: ' + pv.home + ' – ' + pv.away, pv.verdict + ' ' + pv.short, 1.5, me(), true);
      } catch (e) { console.error(e); }
    }
    return '';
  }

  function onSeasonEnd(ctx) {
    if (!lazyInit() || !ctx) return '';
    const L = ledger();
    const total = Math.max(2, num(ctx.total));
    const pos = num(ctx.pos);
    const pf = 0.55 + 0.45 * (total - pos) / (total - 1);
    const tv = Math.round(0.28 * revenue() * pf);
    let bonus = 0;
    if (pos === 1) ['main', 'kit', 'stadium'].forEach(function (s) { if (S.sponsors[s]) bonus += num(S.sponsors[s].titleB); });
    const got = C.change(tv + bonus);
    L.tv += tv; L.bonus += bonus;
    C.finAdd('prizes', got);
    S.pop = clamp(S.pop + (pos === 1 ? 4 : pos <= 3 ? 2.2 : pos <= Math.ceil(total / 2) ? 0.6 : -1.8), 10, 99);
    const cup = C.cup();
    const won = cup && cup.winner === me();
    S.seasons.unshift({ s: C.season(), pos: pos, pts: ctx.row ? ctx.row.pts : 0, champ: ctx.champ, cup: won ? 'Víťaz' : (cup && cup.out ? (cup.exitRound === cup.total - 1 ? 'Finalista' : 'Vypadol') : '—'), cash: Math.round(num(C.budget())), pop: Math.round(S.pop), tickets: L.tickets, tv: tv });
    if (S.seasons.length > 30) S.seasons.length = 30;
    const profit = L.tickets + L.sponsors + L.merch + L.tv + L.bonus - L.upkeep - L.interest;
    pushStory('money', 'Finančná správa ' + C.seasonLabel(C.season()), 'Vstupenky ' + fm(L.tickets) + ', sponzori ' + fm(L.sponsors) + ', merch ' + fm(L.merch) + ', TV ' + fm(L.tv) + ', prevádzka ' + fm(L.upkeep) + ', úroky ' + fm(L.interest) + '.', 2.5, me(), true);
    pushStory('league', ctx.champ + ' je majster ligy ' + C.seasonLabel(C.season()), 'Sezóna sa skončila. ' + me() + ' skončil na ' + pos + '. mieste.', 8, ctx.champ, ctx.champ === me());
    if (won) pushStory('cup', me() + ' vyhral pohár!', 'Trofej putuje do vitríny.', 7, me(), true);
    return 'TV peniaze ' + fm(tv) + (bonus ? ', bonus sponzorov za titul ' + fm(bonus) : '') + '.';
  }

  function onRollover() {
    lazyInit();
    S.season = C.season();
    S.streak = {};
    S.lastLeader = '';
    S.lastEuro = 0;
    ['main', 'kit', 'stadium'].forEach(function (slot) {
      const sp = S.sponsors[slot];
      if (sp && sp.end < C.season()) {
        pushStory('money', 'Sponzorská zmluva s ' + sp.name + ' skončila', 'Vedenie pripravilo nové ponuky.', 2, me(), true);
        S.sponsors[slot] = null;
      }
    });
    S.ticketBase = Math.max(12, Math.round(0.32 * revenue() / (homeRounds() * Math.max(10000, S.cap) * 0.85)));
    genOffers();
    const A = allowance();
    S.T = Math.min(num(C.budget()), S.T + A);
    pushStory('money', 'Vedenie pridelilo prestupový rozpočet ' + fm(A), 'Nová sezóna: k voľným peniazom pribudlo ' + fm(A) + ' (spolu ' + fm(S.T) + '). Mzdový limit: ' + fm(wageCap()) + '.', 3.5, me(), true);
    ledger();
    save();
  }

  // ---------- NÁHĽAD ZÁPASU ----------

  function preview() {
    const nf = C.nextFixture();
    if (!nf || nf.bye || nf.logged) return null;
    const opp = nf.home === me() ? nf.away : nf.home;
    const mineStr = C.strength(me()), oppStr = C.strength(opp);
    const home = nf.home === me();
    const diff = mineStr - oppStr + (home ? 0.6 : -0.6);
    const win = 1 / (1 + Math.exp(-0.2 * diff));
    const row = table().find(function (r) { return r.club === opp; });
    const ros = C.clubRoster(opp).filter(function (p) { return p.club === opp; });
    const scorer = ros.slice().sort(function (a, b) { return num(b.goals) - num(a.goals); })[0];
    const star = ros.slice().sort(function (a, b) { return num(b.ovr) - num(a.ovr); })[0];
    const form = (S.streak[opp] && S.streak[opp].form) || [];
    const verdict = diff > 4 ? 'Jasný favorit.' : diff > 1 ? 'Mierny favorit.' : diff > -1 ? 'Vyrovnaný zápas.' : diff > -4 ? 'Mierny outsider.' : 'Veľký outsider.';
    let short, tac;
    if (diff < -3) { short = 'Odporúčanie: hlboká línia, protiútoky, nižší pressing.'; tac = { press: 'low', line: 'deep', width: 'narrow', tempo: 'normal', style: 'counter' }; }
    else if (diff > 3) { short = 'Odporúčanie: vysoká línia, držanie lopty, široká hra.'; tac = { press: 'high', line: 'high', width: 'wide', tempo: 'fast', style: 'possession' }; }
    else { short = 'Odporúčanie: vyvážený štýl.'; tac = { press: 'mid', line: 'normal', width: 'normal', tempo: 'normal', style: 'balanced' }; }
    return { home: nf.home, away: nf.away, opp: opp, kind: nf.kind, mineStr: mineStr, oppStr: oppStr, win: win, row: row, rank: rankOf(opp), scorer: scorer, star: star, form: form, verdict: verdict, short: short, tac: tac, isHome: home };
  }

  window.u7ApplyTactic = function () {
    const pv = preview();
    if (!pv || typeof window.u6SetTactic !== 'function') return;
    Object.keys(pv.tac).forEach(function (k) { window.u6SetTactic(k, pv.tac[k]); });
    toast('Taktika nastavená podľa odporúčania.');
    try { window.u6Refresh(); } catch (e) {}
    drawPanel();
  };

  // ---------- ROZHRANIE PRE UPDATE 6 ----------

  window.FM7 = {
    guard: guard,
    spent: spent,
    earned: earned,
    trainMult: function () { return 1 + 0.07 * (S.fac.train - 1); },
    label: function () { return 'Prestupový rozpočet: ' + fm(S.T); },
    shortLabel: function () { return 'Rozpočet (prestupy ' + fm(S.T) + ')'; },
    state: function () { return S; },
    story: function (k, h, b, w, c, m) { pushStory(k, h, b, w, c, m); }
  };

  // ---------- SNAPSHOT ----------

  function fixLeagues() {
    const map = {};
    const cnt = {};
    pool().forEach(function (p) {
      if (!p || !p.club || !p.league) return;
      (cnt[p.club] = cnt[p.club] || {})[p.league] = (cnt[p.club][p.league] || 0) + 1;
    });
    Object.keys(cnt).forEach(function (c) {
      let best = '', bn = 0;
      Object.keys(cnt[c]).forEach(function (l) { if (cnt[c][l] > bn) { bn = cnt[c][l]; best = l; } });
      map[c] = best;
    });
    pool().forEach(function (p) { if (p && p.club && map[p.club] && p.league !== map[p.club] && p.club !== C.FREE) p.league = map[p.club]; });
  }

  function getExt() { return JSON.parse(JSON.stringify(S)); }

  function setExt(d) {
    S = fresh();
    if (d && typeof d === 'object') {
      Object.keys(d).forEach(function (k) { S[k] = d[k]; });
      S.fac = Object.assign({ train: 1, med: 1 }, S.fac);
      S.sponsors = Object.assign({ main: null, kit: null, stadium: null }, S.sponsors);
      S.offers = Object.assign({ season: 0, main: [], kit: [], stadium: [] }, S.offers);
      ['build', 'loans', 'hist', 'news', 'seasons'].forEach(function (k) { if (!Array.isArray(S[k])) S[k] = []; });
    }
    try { fixLeagues(); C.invalidate(); } catch (e) {}
  }

  function resetExt() { S = fresh(); }

  window.FM5.registerExt({
    name: 'u7',
    get: getExt,
    set: setExt,
    reset: resetExt,
    gateAdj: gateAdj,
    weekly: weekly,
    onRound: onRound,
    onMatchEnd: onMatchEnd,
    onDay: onDay,
    onSeasonEnd: onSeasonEnd,
    onRollover: onRollover,
    injuryScale: function () { return Math.max(0.5, 1 - 0.07 * (S.fac.med - 1)); }
  });

  // ---------- PANEL „SVET“ ----------

  let open = false;
  let tab = 'news';
  let newsFilter = 'all';
  let loanAmt = 10000000, loanYears = 3;
  const TABS = [['news', '📰 Noviny'], ['match', 'Zápas'], ['fin', 'Financie'], ['club', 'Štadión'], ['spons', 'Sponzori'], ['bank', 'Banka'], ['charts', 'Grafy'], ['career', 'Kariéra']];

  function ensurePanel() {
    let p = document.getElementById('u7-panel');
    if (!p) { p = document.createElement('div'); p.id = 'u7-panel'; document.body.appendChild(p); }
    let b = document.getElementById('u7-icon-btn');
    if (!b) {
      b = document.createElement('button');
      b.id = 'u7-icon-btn'; b.type = 'button'; b.textContent = '📰 Svet';
      b.onclick = function () { window.u7Toggle(); };
      document.body.appendChild(b);
    }
    return p;
  }

  window.u7Toggle = function () { open = !open; drawPanel(); };
  window.u7Tab = function (t) { tab = t; drawPanel(); };
  window.u7Filter = function (f) { newsFilter = f; drawPanel(); };
  window.u7LoanSet = function (a, y) { if (a) loanAmt = num(a); if (y) loanYears = num(y); drawPanel(); };

  function dayLabel(n) { return C.seasonLabel(n.s) + ' • deň ' + n.d; }

  function newsHtml() {
    let list = S.news.filter(function (n) {
      if (newsFilter === 'all') return true;
      if (newsFilter === 'my') return n.m;
      return n.k === newsFilter;
    });
    let html = '<div class="u7-mast"><div class="u7-mt">THE FOOTBALL TIMES</div><div class="u7-md">' + esc(C.seasonLabel(C.season())) + ' • deň ' + C.day() + ' • ' + esc(C.league()) + '</div></div>';
    html += '<div class="u7-chips">' + [['all', 'Všetko']].concat(Object.keys(KINDS).map(function (k) { return [k, KINDS[k]]; })).map(function (f) {
      return '<button type="button" class="u7-chip' + (newsFilter === f[0] ? ' on' : '') + '" onclick="u7Filter(\'' + f[0] + '\')">' + f[1] + '</button>';
    }).join('') + '<button type="button" class="u7-chip' + (newsFilter === 'my' ? ' on' : '') + '" onclick="u7Filter(\'my\')">O mne</button></div>';
    if (!list.length) return html + '<div class="u7-dim">Zatiaľ nič nové. Noviny sa plnia s každým kolom a v prestupovom okne.</div>';
    const recent = list.filter(function (n) { return dayAbs() - n.a <= 12; });
    const lead = (recent.length ? recent : list).slice().sort(function (a, b) { return b.w - a.w || b.a - a.a; })[0];
    html += '<div class="u7-lead"><small>' + esc(KINDS[lead.k] || lead.k) + ' • ' + esc(dayLabel(lead)) + '</small><h3>' + esc(lead.h) + '</h3><p>' + esc(lead.b) + '</p></div>';
    html += list.filter(function (n) { return n !== lead; }).slice(0, 40).map(function (n) {
      return '<div class="u7-story w' + (n.w >= 5 ? 'h' : n.w >= 3 ? 'm' : 'l') + '"><small>' + esc(KINDS[n.k] || n.k) + ' • ' + esc(dayLabel(n)) + '</small><b>' + esc(n.h) + '</b>' + (n.b ? '<span>' + esc(n.b) + '</span>' : '') + '</div>';
    }).join('');
    return html;
  }

  function formChips(f) {
    return (f || []).map(function (r) { return '<span class="u7-fc ' + r + '">' + (r === 'W' ? 'V' : r === 'D' ? 'R' : 'P') + '</span>'; }).join('') || '<small class="u7-dim">—</small>';
  }

  function matchHtml() {
    const pv = preview();
    if (!pv) return '<div class="u7-dim">Najbližšie nemáš zápas (voľný deň, tréning alebo voľné kolo).</div>';
    const wp = Math.round(pv.win * 100);
    return '<div class="u7-card"><div class="u7-h">' + esc(pv.home) + ' – ' + esc(pv.away) + '</div><div class="u7-dim">' + (pv.kind === 'cup' ? 'Pohár' : 'Liga') + ' • ' + (pv.isHome ? 'doma' : 'vonku') + '</div>' +
      '<div class="u7-grid"><div><b>' + pv.mineStr + '</b><small>Tvoja sila</small></div><div><b>' + pv.oppStr + '</b><small>Súper</small></div><div><b>' + wp + ' %</b><small>Šanca na výhru</small></div></div>' +
      '<div class="u7-row"><span>Verdikt</span><b>' + esc(pv.verdict) + '</b></div>' +
      '<div class="u7-row"><span>Súper v tabuľke</span><b>' + pv.rank + '. miesto' + (pv.row ? ' • ' + pv.row.pts + ' b. • skóre ' + pv.row.gf + ':' + pv.row.ga : '') + '</b></div>' +
      '<div class="u7-row"><span>Forma súpera</span><b>' + formChips(pv.form) + '</b></div>' +
      '<div class="u7-row"><span>Najlepší hráč</span><b>' + (pv.star ? esc(pv.star.name) + ' (' + pv.star.ovr + ')' : '—') + '</b></div>' +
      '<div class="u7-row"><span>Najlepší strelec</span><b>' + (pv.scorer && num(pv.scorer.goals) > 0 ? esc(pv.scorer.name) + ' (' + pv.scorer.goals + ')' : '—') + '</b></div>' +
      '<div class="u7-dim" style="margin-top:8px">' + esc(pv.short) + '</div><button type="button" class="u7-btn" onclick="u7ApplyTactic()">Použiť odporúčanú taktiku</button></div>';
  }

  function ledgerRows(L) {
    const rows = [['Vstupenky', L.tickets], ['Sponzori', L.sponsors], ['Merch', L.merch], ['TV peniaze', L.tv], ['Bonusy', L.bonus]];
    const out = [['Prevádzka štadióna a centier', -L.upkeep], ['Úroky z pôžičiek', -L.interest], ['Stavby a zariadenia', -L.facilities], ['Nákupy hráčov', -L.signIn]];
    const inc = rows.reduce(function (s, r) { return s + num(r[1]); }, 0);
    const exp = out.reduce(function (s, r) { return s + num(r[1]); }, 0);
    return rows.concat([['Predaje hráčov', L.sold]]).map(function (r) { return '<div class="u7-row"><span>' + r[0] + '</span><b class="u7-ok">+' + fm(r[1]) + '</b></div>'; }).join('') +
      out.map(function (r) { return '<div class="u7-row"><span>' + r[0] + '</span><b class="u7-red">' + (r[1] ? '−' + fm(-r[1]) : fm(0)) + '</b></div>'; }).join('') +
      '<div class="u7-dim" style="margin-top:6px">Prevádzkový zisk bez transferov: <b>' + fm(inc + exp + (-L.facilities) * 0) + '</b>. Platy hráčov (' + fm(wageBill()) + ' ročne) a bonusy účtuje základná hra.</div>';
  }

  function finHtml() {
    const L = ledger();
    const R = revenue();
    const cap = wageCap();
    const room = Math.max(0, num(C.budget()) - S.T);
    const lock = Math.max(0, S.reqLock - dayAbs());
    return '<div class="u7-grid"><div><b>' + fm(C.budget()) + '</b><small>Hotovosť</small></div><div><b>' + fm(S.T) + '</b><small>Prestupový rozpočet</small></div><div><b>' + C.trust() + ' %</b><small>Dôvera vedenia</small></div>' +
      '<div><b>' + fm(wageBill()) + '</b><small>Platy ročne</small></div><div><b>' + fm(cap) + '</b><small>Mzdový limit</small></div><div><b>' + fm(R) + '</b><small>Odhad príjmov</small></div></div>' +
      '<div class="u7-dim">Prestupový rozpočet určuje vedenie: na začiatku sezóny pridelí časť očakávaného zisku (podľa dôvery) a z predaja hráčov ti vráti 75 %. Peniaze navyše sú rezerva.' + (S.ban ? ' <b class="u7-red">Prestupy sú zakázané (nesplátky).</b>' : '') + '</div>' +
      '<button type="button" class="u7-btn" onclick="u7RequestBudget()"' + (room < 1e6 || lock ? ' disabled' : '') + '>Požiadať o navýšenie rozpočtu' + (lock ? ' (' + lock + ' dní)' : '') + '</button>' +
      '<div class="u7-sec"><div class="u7-h">Ceny lístkov</div><select onchange="u7SetTicket(this.value)">' + [['1', 'Veľmi lacné (−30 % cena, plný štadión)'], ['2', 'Lacné'], ['3', 'Štandardné'], ['4', 'Drahšie'], ['5', 'Prémiové (+45 % cena, menej divákov)']].map(function (o) { return '<option value="' + o[0] + '"' + (String(S.ticket) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>' +
      '<div class="u7-dim">Posledná návštevnosť: ' + (S.att.last ? S.att.last.toLocaleString('sk-SK') + ' (' + Math.round(S.att.fill * 100) + ' %)' : '—') + ' • kapacita ' + S.cap.toLocaleString('sk-SK') + ' • obľúbenosť klubu ' + Math.round(S.pop) + '/100</div></div>' +
      '<div class="u7-sec"><div class="u7-h">Sezóna ' + esc(C.seasonLabel(C.season())) + '</div>' + ledgerRows(L) + '</div>';
  }

  function levelBar(l) { let s = ''; for (let i = 1; i <= 5; i++) s += '<i class="' + (i <= l ? 'on' : '') + '"></i>'; return '<span class="u7-lv">' + s + '</span>'; }

  function clubHtml() {
    const bT = building('train'), bM = building('med'), bS = building('seats');
    const stat = function (b) { return b ? '<div class="u7-dim">Prebieha stavba: ' + esc(b.label) + ' – ešte ' + Math.max(0, b.done - dayAbs()) + ' dní.</div>' : ''; };
    return '<div class="u7-card"><div class="u7-h">Štadión</div><div class="u7-row"><span>Kapacita</span><b>' + S.cap.toLocaleString('sk-SK') + '</b></div>' + stat(bS) +
      '<button type="button" class="u7-btn" onclick="u7Upgrade(\'seats\')"' + (bS || S.cap >= 90000 ? ' disabled' : '') + '>+5 000 miest (' + fm(seatCost()) + ', 150 dní)</button>' +
      '<div class="u7-dim">Väčší štadión = viac divákov a príjmov, ale vyššia prevádzka.</div></div>' +
      '<div class="u7-card"><div class="u7-h">Tréningové centrum ' + levelBar(S.fac.train) + '</div><div class="u7-dim">Úroveň ' + S.fac.train + '/5 • rýchlejší rast hráčov (+' + Math.round(7 * (S.fac.train - 1)) + ' %).</div>' + stat(bT) +
      (S.fac.train < 5 ? '<button type="button" class="u7-btn" onclick="u7Upgrade(\'train\')"' + (bT ? ' disabled' : '') + '>Vylepšiť (' + fm(TRAIN_COST[S.fac.train + 1]) + ', 70 dní)</button>' : '<div class="u7-ok">Maximum.</div>') + '</div>' +
      '<div class="u7-card"><div class="u7-h">Zdravotné centrum ' + levelBar(S.fac.med) + '</div><div class="u7-dim">Úroveň ' + S.fac.med + '/5 • kratšie zranenia (−' + Math.round(7 * (S.fac.med - 1)) + ' %).</div>' + stat(bM) +
      (S.fac.med < 5 ? '<button type="button" class="u7-btn" onclick="u7Upgrade(\'med\')"' + (bM ? ' disabled' : '') + '>Vylepšiť (' + fm(MED_COST[S.fac.med + 1]) + ', 60 dní)</button>' : '<div class="u7-ok">Maximum.</div>') + '</div>' +
      '<div class="u7-dim">Stavby platíš z hotovosti (nie z prestupového rozpočtu). Prevádzka ročne: ' + fm(upkeepYear()) + '.</div>';
  }

  function sponsHtml() {
    let html = '<div class="u7-dim">Sponzori platia ročnú sumu po kolách, plus bonus za každú výhru a za titul. Dlhšia zmluva = stabilita, kratšia = vyššia ročná suma.</div>';
    ['main', 'kit', 'stadium'].forEach(function (slot) {
      const sp = S.sponsors[slot];
      html += '<div class="u7-card"><div class="u7-h">' + SP_SLOT[slot] + '</div>';
      if (sp) {
        html += '<div class="u7-row"><span>' + esc(sp.name) + '</span><b>' + fm(sp.yearly) + ' / rok</b></div><div class="u7-dim">do ' + esc(C.seasonLabel(sp.end)) + ' • bonus za výhru ' + fm(sp.winB) + ' • za titul ' + fm(sp.titleB) + '</div>';
      } else if (S.offers[slot] && S.offers[slot].length) {
        html += S.offers[slot].map(function (o, i) {
          return '<div class="u7-row"><span><b>' + esc(o.name) + '</b><small> ' + o.years + ' r. • výhra ' + esc(fm(o.winB)) + ' • titul ' + esc(fm(o.titleB)) + '</small></span><span><b>' + fm(o.yearly) + '</b> <button class="u7-mini" onclick="u7TakeSponsor(\'' + slot + '\',' + i + ')">Prijať</button></span></div>';
        }).join('') + '<div class="u7-dim">Ak do 3. kola nevyberieš, vedenie podpíše strednú ponuku.</div>';
      } else html += '<div class="u7-dim">' + (slot === 'stadium' ? 'Pomenovanie štadióna vyžaduje kapacitu 25 000 a obľúbenosť 45.' : 'Žiadne ponuky.') + '</div>';
      html += '</div>';
    });
    return html;
  }

  function bankHtml() {
    const md = maxDebt();
    const rate = 0.045 + 0.03 * (1 - C.trust() / 100) + 0.008 * loanYears;
    let html = '<div class="u7-grid"><div><b>' + fm(totalDebt()) + '</b><small>Dlh</small></div><div><b>' + fm(md) + '</b><small>Môžeš si požičať</small></div><div><b>' + (rate * 100).toFixed(1) + ' %</b><small>Úrok</small></div></div>' +
      '<div class="u7-dim">Pôžička okamžite zvýši hotovosť aj prestupový rozpočet, ale každé kolo platíš splátku a úrok. Pri nesplátkach vedenie zakáže prestupy.</div>' +
      '<div class="u7-sec"><div class="u7-h">Nová pôžička</div><div class="u7-tg"><label>Suma<select onchange="u7LoanSet(this.value,0)">' + [5, 10, 20, 40, 80].map(function (m) { return '<option value="' + m * 1e6 + '"' + (loanAmt === m * 1e6 ? ' selected' : '') + '>' + m + ' mil. €</option>'; }).join('') + '</select></label>' +
      '<label>Doba<select onchange="u7LoanSet(0,this.value)">' + [1, 2, 3, 4, 5].map(function (y) { return '<option value="' + y + '"' + (loanYears === y ? ' selected' : '') + '>' + y + ' r.</option>'; }).join('') + '</select></label></div>' +
      '<button type="button" class="u7-btn" onclick="u7TakeLoan(' + loanAmt + ',' + loanYears + ')"' + (loanAmt > md ? ' disabled' : '') + '>Vziať pôžičku</button></div>';
    html += S.loans.length ? S.loans.map(function (l) {
      return '<div class="u7-card"><div class="u7-row"><span>Pôžička ' + fm(l.principal) + ' (' + l.years + ' r., ' + (l.rate * 100).toFixed(1) + ' %)</span><b>zostáva ' + fm(l.left) + '</b></div><button type="button" class="u7-btn dark" onclick="u7RepayLoan(\'' + l.id + '\')">Splatiť predčasne</button></div>';
    }).join('') : '<div class="u7-dim">Žiadne pôžičky.</div>';
    return html;
  }

  function lineChart(title, vals, o) {
    o = o || {};
    if (vals.length < 2) return '<div class="u7-sec"><div class="u7-h">' + title + '</div><div class="u7-dim">Zatiaľ málo údajov (odohraj pár kôl).</div></div>';
    const w = 340, h = 110, pad = 6;
    let mn = Math.min.apply(null, vals), mx = Math.max.apply(null, vals);
    if (mn === mx) { mn -= 1; mx += 1; }
    const X = function (i) { return pad + i * (w - 2 * pad) / (vals.length - 1); };
    const Y = function (v) { const t = (v - mn) / (mx - mn); return pad + (o.invert ? t : 1 - t) * (h - 2 * pad); };
    const pts = vals.map(function (v, i) { return X(i).toFixed(1) + ',' + Y(v).toFixed(1); }).join(' ');
    const fmtv = o.fmt || function (v) { return String(Math.round(v)); };
    return '<div class="u7-sec"><div class="u7-h">' + title + '</div><svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" class="u7-svg"><polyline fill="none" stroke="#40d98a" stroke-width="2" points="' + pts + '"/>' +
      '<text x="' + pad + '" y="' + (h - 1) + '" fill="#8b9bb3" font-size="9">min ' + esc(fmtv(mn)) + '</text><text x="' + (w - pad) + '" y="' + (h - 1) + '" fill="#8b9bb3" font-size="9" text-anchor="end">max ' + esc(fmtv(mx)) + '</text></svg></div>';
  }

  function chartsHtml() {
    const H = S.hist.slice(-60);
    return lineChart('Miesto v tabuľke (hore = lepšie)', H.map(function (x) { return x.pos; }), { invert: true }) +
      lineChart('Body v lige', H.map(function (x) { return x.pts; })) +
      lineChart('Hotovosť v klube', H.map(function (x) { return x.cash; }), { fmt: function (v) { return fm(v); } }) +
      lineChart('Prestupový rozpočet', H.map(function (x) { return x.T; }), { fmt: function (v) { return fm(v); } });
  }

  function careerHtml() {
    const titles = S.seasons.filter(function (x) { return x.pos === 1; }).length;
    const cups = S.seasons.filter(function (x) { return x.cup === 'Víťaz'; }).length;
    let html = '<div class="u7-grid"><div><b>' + S.seasons.length + '</b><small>Odohrané sezóny</small></div><div><b>' + titles + '</b><small>Tituly</small></div><div><b>' + cups + '</b><small>Poháre</small></div></div>';
    html += '<div class="u7-dim">Rekordný prestup hry: ' + (S.rec.fee ? '<b>' + esc(S.rec.name) + ' – ' + fm(S.rec.fee) + '</b> (' + esc(C.seasonLabel(S.rec.s)) + ')' : '—') + '</div>';
    html += S.seasons.length ? '<div class="u7-scroll"><table class="u7-table"><thead><tr><th>Sezóna</th><th>Miesto</th><th>Body</th><th>Pohár</th><th>Hotovosť</th></tr></thead><tbody>' + S.seasons.map(function (x) {
      return '<tr><td>' + esc(C.seasonLabel(x.s)) + '</td><td>' + x.pos + '.</td><td>' + x.pts + '</td><td>' + esc(x.cup) + '</td><td>' + fm(x.cash) + '</td></tr>';
    }).join('') + '</tbody></table></div>' : '<div class="u7-dim">História sa vytvorí po prvej dohranej sezóne.</div>';
    return html;
  }

  function drawPanel() {
    const s = st();
    const p = ensurePanel();
    const b = document.getElementById('u7-icon-btn');
    const ready = !!(s && s.players && C.hasState());
    b.style.display = ready ? 'block' : 'none';
    if (!ready || !open) { p.style.display = 'none'; return; }
    try { C.sync(); lazyInit(); } catch (e) {}
    let body = '';
    try {
      body = tab === 'match' ? matchHtml() : tab === 'fin' ? finHtml() : tab === 'club' ? clubHtml() : tab === 'spons' ? sponsHtml() : tab === 'bank' ? bankHtml() : tab === 'charts' ? chartsHtml() : tab === 'career' ? careerHtml() : newsHtml();
    } catch (e) { body = '<div class="u7-warn">Chyba: ' + esc(e.message) + '</div>'; console.error(e); }
    const keep = p.scrollTop;
    p.style.display = 'block';
    p.innerHTML = '<div class="u7-phead"><b>📰 Svet – ' + esc(me()) + '</b><button type="button" class="u7-x" onclick="u7Toggle()">✕</button></div><div class="u7-ptabs">' +
      TABS.map(function (t) { return '<button type="button" class="u7-chip' + (tab === t[0] ? ' on' : '') + '" onclick="u7Tab(\'' + t[0] + '\')">' + t[1] + '</button>'; }).join('') + '</div><div class="u7-pbody">' + body + '</div>';
    p.scrollTop = keep;
  }

  function ensureStyle() {
    if (document.getElementById('u7-style')) return;
    const el = document.createElement('style');
    el.id = 'u7-style';
    el.textContent = `
      #u7-icon-btn{display:none;position:fixed;right:14px;bottom:110px;z-index:9998;padding:10px 14px;background:#8a5a1c;color:#fff;border:2px solid #fff;border-radius:12px;font-weight:700;font-size:13px;width:auto;margin:0;}
      #u7-panel{display:none;position:fixed;left:8px;right:8px;top:8px;bottom:8px;max-width:640px;margin:auto;background:#0f1722;color:#e6edf3;border:1px solid #2b3a4f;border-radius:14px;z-index:99999;overflow:auto;padding:12px;}
      .u7-phead{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;} .u7-ptabs{display:flex;gap:5px;overflow-x:auto;padding-bottom:6px;} .u7-pbody{padding-bottom:20px;}
      button.u7-chip{flex:none;width:auto;margin:0;padding:6px 10px;font-size:12px;background:#26344a;color:#e6edf3;border:1px solid #35435a;border-radius:16px;font-weight:600;} button.u7-chip.on{background:#e0a030;color:#1b1204;border-color:#e0a030;}
      .u7-chips{display:flex;flex-wrap:wrap;gap:5px;margin:8px 0;}
      button.u7-btn{width:auto;margin:6px 6px 0 0;padding:9px 14px;font-size:13px;border-radius:9px;background:#e0a030;color:#1b1204;border:0;font-weight:700;} button.u7-btn.dark{background:#26344a;color:#fff;border:1px solid #35435a;} button.u7-btn:disabled{opacity:.45;}
      button.u7-mini{width:auto;margin:0;padding:3px 9px;font-size:11px;border-radius:7px;background:#26344a;color:#fff;border:1px solid #3d547a;font-weight:600;}
      .u7-x{width:34px!important;height:34px;padding:0!important;margin:0!important;background:#26344a!important;color:#fff!important;border:1px solid #35435a!important;border-radius:50%;font-size:14px;flex:none;}
      .u7-dim{color:#8b9bb3;font-size:12px;margin:4px 0;} .u7-ok{color:#4ee08a;} .u7-red{color:#ff8a80;} .u7-warn{background:#4a3a14;border:1px solid #8a6a1c;color:#ffe9a8;padding:9px;border-radius:9px;}
      .u7-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:6px 0;} .u7-grid>div{background:#0e1520;border-radius:8px;padding:7px;text-align:center;} .u7-grid b{display:block;font-size:14px;} .u7-grid small{color:#8b9bb3;font-size:10px;}
      .u7-sec,.u7-card{background:#1b2435;border:1px solid #26344a;border-radius:11px;padding:10px;margin:9px 0;} .u7-h{font-weight:800;margin-bottom:6px;font-size:13px;}
      .u7-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid #1d2a3d;font-size:13px;} .u7-row small{color:#8b9bb3;}
      .u7-tg{display:grid;grid-template-columns:1fr 1fr;gap:6px;} .u7-tg label,.u7-sec select{font-size:12px;color:#a5b1c5;} .u7-tg select,.u7-sec select{width:100%;margin:3px 0 0;}
      .u7-mast{text-align:center;border-top:3px double #e0a030;border-bottom:3px double #e0a030;padding:8px 0;margin-bottom:6px;} .u7-mt{font-family:Georgia,serif;font-size:22px;font-weight:800;letter-spacing:1px;} .u7-md{font-size:11px;color:#8b9bb3;}
      .u7-lead{background:#1b2435;border-left:4px solid #e0a030;border-radius:8px;padding:10px;margin:8px 0;} .u7-lead h3{font-family:Georgia,serif;font-size:19px;margin:4px 0;} .u7-lead p{margin:4px 0;color:#c8d3e6;font-size:13px;} .u7-lead small,.u7-story small{color:#8b9bb3;font-size:10.5px;}
      .u7-story{border-bottom:1px solid #1d2a3d;padding:7px 2px;} .u7-story b{display:block;font-size:13.5px;margin:2px 0;} .u7-story span{display:block;color:#a5b1c5;font-size:12px;} .u7-story.wh b{color:#ffd166;} .u7-story.wm b{color:#e6edf3;}
      .u7-fc{display:inline-block;width:18px;height:18px;line-height:18px;text-align:center;border-radius:4px;font-size:11px;font-weight:800;margin-left:2px;} .u7-fc.W{background:#1b8f55;} .u7-fc.D{background:#6b6b75;} .u7-fc.L{background:#a03a3a;}
      .u7-lv i{display:inline-block;width:12px;height:8px;background:#26344a;margin-left:2px;border-radius:2px;} .u7-lv i.on{background:#e0a030;}
      .u7-scroll{overflow-x:auto;} table.u7-table{border-collapse:collapse;width:100%;font-size:12px;white-space:nowrap;} .u7-table th{color:#8b9bb3;text-align:left;padding:6px 5px;border-bottom:1px solid #35435a;} .u7-table td{padding:6px 5px;border-bottom:1px solid #26344a;}
      .u7-svg{background:#0e1520;border-radius:8px;}
    `;
    document.head.appendChild(el);
  }

  function boot() {
    ensureStyle();
    drawPanel();
    setInterval(function () { try { drawPanel(); } catch (e) {} }, 3000);
  }

  window.u7Debug = { S: function () { return S; }, aiTick: aiTick, aiTransfer: aiTransfer, preview: preview, revenue: revenue, allowance: allowance, lazyInit: lazyInit, pushStory: pushStory };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
