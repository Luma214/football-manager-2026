/* upgrade9.js – ULTIMATE TEAM (samostatný mód, oddelený od kariéry) */
(function () {
  'use strict';
  if (window.FM9 && window.FM9.loaded) return;

  const KEY = 'fm9_ut_v1';
  const g = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function h32(s) { s = String(s); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function sr(seed) { return mulberry(h32(seed)); }
  function det(s) { return h32(s) / 4294967296; }
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const num = function (v) { v = Number(v); return isFinite(v) ? v : 0; };
  function fc(n) { n = Math.round(num(n)); return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function pick(arr, r) { return arr[Math.floor((r || Math.random)() * arr.length) % arr.length]; }
  function ri(a, b, r) { return a + Math.floor((r || Math.random)() * (b - a + 1)); }

  // ------------------------------------------------------------------
  //  LIGY (top 10 krajín, 1. a 2. liga)
  // ------------------------------------------------------------------
  const LGDEF = [
    { k: 'ENG1', c: 'ENG', t: 1, n: 'Premier League', s: 'PL', size: 20, str: 75, clubs: 'Manchester City|Arsenal|Liverpool|Chelsea|Manchester United|Tottenham Hotspur|Newcastle United|Aston Villa|Brighton|West Ham United|Crystal Palace|Fulham|Brentford|Everton|Wolverhampton Wanderers|Nottingham Forest|Bournemouth|Leeds United|Sunderland|Burnley' },
    { k: 'ENG2', c: 'ENG', t: 2, n: 'Championship', s: 'CH', size: 24, str: 66, clubs: 'Leicester City|Southampton|Ipswich Town|Norwich City|West Bromwich Albion|Middlesbrough|Sheffield United|Sheffield Wednesday|Coventry City|Watford|Stoke City|Swansea City|Hull City|Preston North End|Bristol City|Blackburn Rovers|Millwall|Queens Park Rangers|Portsmouth|Derby County|Oxford United|Plymouth Argyle|Cardiff City|Birmingham City' },
    { k: 'ESP1', c: 'ESP', t: 1, n: 'La Liga', s: 'LL', size: 20, str: 74, clubs: 'Real Madrid|FC Barcelona|Atlético Madrid|Athletic Club|Real Sociedad|Villarreal|Real Betis|Sevilla FC|Valencia CF|Girona FC|Celta de Vigo|CA Osasuna|RCD Mallorca|Rayo Vallecano|Getafe CF|Deportivo Alavés|RCD Espanyol|Elche CF|Levante UD|Real Oviedo' },
    { k: 'ESP2', c: 'ESP', t: 2, n: 'La Liga 2', s: 'L2', size: 22, str: 65, clubs: 'Real Zaragoza|Sporting Gijón|Racing Santander|Granada CF|UD Las Palmas|CD Leganés|Real Valladolid|Cádiz CF|Málaga CF|Deportivo La Coruña|UD Almería|Burgos CF|Albacete Balompié|SD Eibar|Córdoba CF|CD Castellón|SD Huesca|CD Mirandés|Cultural Leonesa|SD Ponferradina|Real Sociedad B|FC Andorra' },
    { k: 'ITA1', c: 'ITA', t: 1, n: 'Serie A', s: 'SA', size: 20, str: 73, clubs: 'Inter|AC Milan|Juventus|Napoli|Atalanta|AS Roma|Lazio|Fiorentina|Bologna|Torino|Genoa|Udinese|Como|Cagliari|Parma|Sassuolo|Lecce|Hellas Verona|Cremonese|Pisa' },
    { k: 'ITA2', c: 'ITA', t: 2, n: 'Serie B', s: 'SB', size: 20, str: 64, clubs: 'Palermo|Sampdoria|Venezia|Frosinone|Bari|Cesena|Modena|Spezia|Catanzaro|Empoli|Monza|Juve Stabia|Reggiana|Cittadella|Südtirol|Mantova|Carrarese|Avellino|Padova|Pescara' },
    { k: 'GER1', c: 'GER', t: 1, n: 'Bundesliga', s: 'BL', size: 18, str: 73, clubs: 'Bayern München|Borussia Dortmund|RB Leipzig|Bayer Leverkusen|Eintracht Frankfurt|VfB Stuttgart|SC Freiburg|VfL Wolfsburg|Borussia Mönchengladbach|1. FSV Mainz 05|TSG Hoffenheim|FC Augsburg|Werder Bremen|Union Berlin|1. FC Köln|Hamburger SV|FC St. Pauli|1. FC Heidenheim' },
    { k: 'GER2', c: 'GER', t: 2, n: 'Bundesliga 2', s: 'B2', size: 18, str: 64, clubs: 'Schalke 04|Hertha BSC|Hannover 96|Fortuna Düsseldorf|1. FC Nürnberg|Karlsruher SC|SV Darmstadt 98|Hansa Rostock|Holstein Kiel|Greuther Fürth|VfL Bochum|1. FC Kaiserslautern|SC Paderborn 07|Eintracht Braunschweig|SV Elversberg|1. FC Magdeburg|Preußen Münster|SSV Ulm 1846' },
    { k: 'FRA1', c: 'FRA', t: 1, n: 'Ligue 1', s: 'L1', size: 18, str: 72, clubs: 'Paris Saint-Germain|Olympique de Marseille|AS Monaco|LOSC Lille|Olympique Lyonnais|OGC Nice|RC Lens|Stade Rennais|RC Strasbourg|Toulouse FC|FC Nantes|Stade Brestois 29|Stade de Reims|Le Havre AC|AJ Auxerre|Angers SCO|FC Lorient|FC Metz' },
    { k: 'FRA2', c: 'FRA', t: 2, n: 'Ligue 2', s: 'F2', size: 18, str: 63, clubs: 'AS Saint-Étienne|Girondins de Bordeaux|Paris FC|Stade Lavallois|Clermont Foot|ESTAC Troyes|Pau FC|Amiens SC|Grenoble Foot 38|Rodez AF|USL Dunkerque|EA Guingamp|Red Star FC|FC Annecy|SC Bastia|SM Caen|Montpellier HSC|FC Martigues' },
    { k: 'POR1', c: 'POR', t: 1, n: 'Liga Portugal', s: 'LP', size: 18, str: 69, clubs: 'SL Benfica|FC Porto|Sporting CP|SC Braga|Vitória SC|Boavista FC|FC Famalicão|Estoril Praia|Gil Vicente FC|Moreirense FC|Casa Pia AC|Rio Ave FC|CD Santa Clara|FC Arouca|CD Nacional|Estrela da Amadora|AVS Futebol SAD|SC Farense' },
    { k: 'POR2', c: 'POR', t: 2, n: 'Liga Portugal 2', s: 'P2', size: 18, str: 60, clubs: 'CS Marítimo|Académica de Coimbra|Leixões SC|FC Vizela|CD Tondela|FC Penafiel|FC Paços de Ferreira|CD Feirense|SC Torreense|CD Mafra|UD Oliveirense|Académico de Viseu|Portimonense SC|União de Leiria|SL Benfica B|FC Porto B|Sporting CP B|GD Chaves' },
    { k: 'NED1', c: 'NED', t: 1, n: 'Eredivisie', s: 'ER', size: 18, str: 68, clubs: 'Ajax|PSV Eindhoven|Feyenoord|AZ Alkmaar|FC Twente|FC Utrecht|Sparta Rotterdam|Go Ahead Eagles|SC Heerenveen|NEC Nijmegen|FC Groningen|Fortuna Sittard|PEC Zwolle|Heracles Almelo|NAC Breda|Willem II|RKC Waalwijk|FC Volendam' },
    { k: 'NED2', c: 'NED', t: 2, n: 'Eerste Divisie', s: 'E2', size: 18, str: 59, clubs: 'Almere City FC|ADO Den Haag|Roda JC Kerkrade|De Graafschap|VVV-Venlo|FC Eindhoven|SC Cambuur|TOP Oss|MVV Maastricht|Helmond Sport|FC Dordrecht|Telstar|Excelsior|Jong Ajax|Jong PSV|Jong AZ|FC Emmen|Vitesse' },
    { k: 'BEL1', c: 'BEL', t: 1, n: 'Pro League', s: 'BP', size: 16, str: 66, clubs: 'Club Brugge|RSC Anderlecht|KRC Genk|Union Saint-Gilloise|KAA Gent|Royal Antwerp FC|Standard Liège|Cercle Brugge|KV Mechelen|Sint-Truidense VV|KVC Westerlo|Sporting Charleroi|OH Leuven|SV Zulte Waregem|Beerschot|KV Kortrijk' },
    { k: 'BEL2', c: 'BEL', t: 2, n: 'Challenger Pro League', s: 'B2', size: 12, str: 57, clubs: 'KV Oostende|Lommel SK|RWD Molenbeek|Patro Eisden|Club NXT|Lierse Kempenzonen|Francs Borains|RFC Seraing|Jong Genk|Jong Anderlecht|KAS Eupen|FCV Dender EH' },
    { k: 'TUR1', c: 'TUR', t: 1, n: 'Süper Lig', s: 'SL', size: 18, str: 67, clubs: 'Galatasaray|Fenerbahçe|Beşiktaş|Trabzonspor|İstanbul Başakşehir|Samsunspor|Göztepe|Kasımpaşa|Konyaspor|Antalyaspor|Alanyaspor|Kayserispor|Gaziantep FK|Çaykur Rizespor|Eyüpspor|Fatih Karagümrük|Kocaelispor|Gençlerbirliği' },
    { k: 'TUR2', c: 'TUR', t: 2, n: '1. Lig', s: 'T2', size: 18, str: 58, clubs: 'Bursaspor|Sivasspor|Adana Demirspor|Hatayspor|Pendikspor|MKE Ankaragücü|Altay SK|Boluspor|Bodrum FK|Manisa FK|Sakaryaspor|Erzurumspor FK|Keçiörengücü|Çorum FK|Şanlıurfaspor|Amed SK|İstanbulspor|Ümraniyespor' },
    { k: 'SCO1', c: 'SCO', t: 1, n: 'Premiership', s: 'SP', size: 12, str: 62, clubs: 'Celtic|Rangers|Heart of Midlothian|Hibernian|Aberdeen|Dundee United|Motherwell|St Mirren|Kilmarnock|Livingston|Dundee|Falkirk' },
    { k: 'SCO2', c: 'SCO', t: 2, n: 'Championship (SCO)', s: 'S2', size: 10, str: 54, clubs: 'Partick Thistle|Ayr United|Raith Rovers|Queen\'s Park|Greenock Morton|Dunfermline Athletic|Airdrieonians|Ross County|Hamilton Academical|Inverness CT' }
  ];
  LGDEF.forEach(function (l) { l.list = l.clubs.split('|'); });
  const LGBY = {};
  LGDEF.forEach(function (l) { LGBY[l.k] = l; });
  LGBY.ICN = { k: 'ICN', c: 'ICN', t: 0, n: 'Ikony', s: 'ICN', size: 0, str: 0, list: [] };

  const NATS = 'ENG ESP FRA GER ITA POR NED BEL TUR SCO BRA ARG URU COL CRO SRB POL DEN SWE NOR SUI AUT MAR SEN NGA CIV GHA JPN KOR USA MEX CZE SVK WAL IRL UKR GRE ALG CMR EGY'.split(' ');
  const NATW = [9, 8, 12, 7, 6, 6, 5, 3, 3, 3, 10, 6, 2, 3, 2, 2, 2, 2, 2, 1, 1, 1, 2, 2, 3, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
  const NATWSUM = NATW.reduce(function (a, b) { return a + b; }, 0);
  const NAMES = {
    ENG: 'Jack Harry Oliver Charlie Jude Tyler Ben Callum Mason Reece Luke Declan|Walker Thompson Hughes Foster Palmer Bennett Barnes Fletcher Hartley Carter Mitchell Parker Collins Watson Brooks Cooper',
    ESP: 'Pablo Álvaro Hugo Iker Adrián Marc Unai Aitor Sergio Dani Raúl Jon|Navarro Ortega Serrano Gil Castro Vega Iglesias Ramos Herrero Medina Cano Prieto Lozano Guerrero Soler Marín',
    FRA: 'Kylian Théo Lucas Hugo Antoine Mathis Enzo Rayan Maxime Nolan Yanis Lenny|Dubois Moreau Laurent Lefèvre Girard Bonnet Dupont Fontaine Rousseau Blanc Chevalier Morel Faure Mercier Lambert Perrin',
    GER: 'Jamal Florian Leon Lukas Felix Niklas Jonas Tim Moritz Kai Noel Paul|Müller Schmidt Schneider Fischer Weber Wagner Becker Hoffmann Koch Richter Klein Wolf Neumann Schwarz Zimmermann Braun',
    ITA: 'Lorenzo Matteo Alessandro Federico Giacomo Riccardo Nicolò Davide Samuele Tommaso Edoardo Marco|Rossi Ferrari Esposito Bianchi Romano Colombo Ricci Marino Greco Bruno Gallo Conti Costa Giordano Mancini Rizzo',
    POR: 'João Rúben Diogo Tiago Gonçalo Nuno Rafael Pedro Duarte Francisco Bernardo Vítor|Ferreira Gomes Pinto Mendes Carvalho Correia Teixeira Cardoso Lourenço Matos Ramalho Barros Tavares Monteiro Moura Antunes',
    NED: 'Daan Sem Jesse Noah Luuk Bram Ryan Teun Xavi Mees Tijjani Stijn|Bakker Jansen Visser Smit Mulder Bos Vos Peters Hendriks Dekker Brouwer Dijkstra Kuipers Veenstra Hoekstra Willems',
    BEL: 'Arthur Lars Jérémy Yannick Thibaut Dries Kevin Romeo Leandro Amadou Matteo Wout|Peeters Maes Janssens Claes Willems Jacobs Mertens Goossens Wouters Hermans Dumont Aerts Michiels Smets',
    TUR: 'Arda Hakan Kenan Orkun Ferdi Barış Cenk Zeki Yusuf Kerem Can Mert|Güler Yıldız Kökçü Kadıoğlu Yılmaz Tosun Çelik Akgün Aktürkoğlu Uzun Demiral Bardakcı Yazıcı Kahveci Ayhan Özcan',
    SCO: 'Andy Scott John Kieran Billy Lewis Ryan Che Lyndon Callum Stuart Jack|Robertson McTominay McGinn Tierney Gilmour Ferguson Christie Adams Dykes McGregor Armstrong Hendry Shankland Patterson Gunn Campbell',
    BRA: 'Gabriel Matheus Vinícius Rodrygo Endrick Lucas Bruno Caio Pedro Rafael Wesley Igor|Silva Santos Oliveira Souza Pereira Costa Ribeiro Carvalho Almeida Barbosa Cardoso Teixeira Moreira Rocha Freitas Araújo',
    ARG: 'Lautaro Matías Nicolás Facundo Thiago Julián Franco Agustín Bruno Joaquín Santiago Tomás|Gómez Fernández Rodríguez Martínez Sosa Acosta Benítez Romero Álvarez Molina Ledesma Ibarra Paz Cabrera Ojeda Peralta'
  };
  Object.keys(NAMES).forEach(function (k) { const p = NAMES[k].split('|'); NAMES[k] = [p[0].split(' '), p[1].split(' ')]; });
  const NAMEKEYS = Object.keys(NAMES);

  function genName(nat, r) {
    const t = NAMES[nat] || NAMES[NAMEKEYS[Math.floor(r() * NAMEKEYS.length)]];
    return pick(t[0], r) + ' ' + pick(t[1], r);
  }
  function natFor(id, lgc) {
    const x = det(id + '|n');
    if (lgc && NATS.indexOf(lgc) >= 0 && x < 0.52) return lgc;
    let y = det(id + '|m') * NATWSUM, i = 0;
    while (i < NATW.length - 1 && y >= NATW[i]) { y -= NATW[i]; i++; }
    return NATS[i];
  }

  // ------------------------------------------------------------------
  //  POZÍCIE A ŠTATISTIKY
  // ------------------------------------------------------------------
  const POS_OK = 'GK CB LB RB LWB RWB CDM CM CAM LM RM LW RW ST CF'.split(' ');
  const POS_MAP = { LF: 'LW', RF: 'RW', LS: 'ST', RS: 'ST', SW: 'CB', RCB: 'CB', LCB: 'CB', RDM: 'CDM', LDM: 'CDM', RCM: 'CM', LCM: 'CM', RAM: 'CAM', LAM: 'CAM', RWF: 'RW', LWF: 'LW' };
  function normPos(x) { x = String(x || '').trim().toUpperCase(); if (POS_OK.indexOf(x) >= 0) return x; return POS_MAP[x] || ''; }
  const SG = { GK: 'G', CB: 'D', LB: 'D', RB: 'D', LWB: 'D', RWB: 'D', CDM: 'M', CM: 'M', CAM: 'M', LM: 'M', RM: 'M', LW: 'A', RW: 'A', ST: 'A', CF: 'A' };
  const EQ = { ST: ['ST', 'CF'], CF: ['CF', 'ST'], LW: ['LW', 'LM'], RW: ['RW', 'RM'], LM: ['LM', 'LW'], RM: ['RM', 'RW'], LB: ['LB', 'LWB'], LWB: ['LWB', 'LB'], RB: ['RB', 'RWB'], RWB: ['RWB', 'RB'], CDM: ['CDM'], CM: ['CM'], CAM: ['CAM'], CB: ['CB'], GK: ['GK'] };
  const PROF = {
    ST: [0, 4, -8, -2, -35, 1], LW: [5, -2, -3, 4, -35, -9], RW: [5, -2, -3, 4, -35, -9], CF: [0, 3, -3, 2, -32, -3],
    CAM: [-1, -1, 5, 5, -25, -10], CM: [-8, -6, 5, 0, -8, -1], CDM: [-10, -14, 0, -5, 5, 5], LM: [4, -5, 0, 3, -22, -9], RM: [4, -5, 0, 3, -22, -9],
    CB: [-12, -30, -12, -15, 4, 5], LB: [0, -25, -6, -5, -3, -3], RB: [0, -25, -6, -5, -3, -3], LWB: [2, -22, -4, -3, -4, -4], RWB: [2, -22, -4, -3, -4, -4], GK: [0, 0, 0, 0, 0, 0]
  };
  function statsOf(p) {
    if (p.st) return p.st;
    const o = p.ovr, pr = PROF[p.pos] || PROF.CM;
    const r = sr(p.id + '|st');
    let st;
    if (p.pos === 'GK') st = [0, 1, 2, 3, 4, 5].map(function () { return clamp(Math.round(o + (r() - 0.5) * 10), 25, 99); });
    else st = pr.map(function (d) { return clamp(Math.round(o + d + (r() - 0.5) * 12), 18, 99); });
    p.st = st;
    p.sm = clamp(Math.round(1.2 + (st[3] - 40) / 17 + r() * 1.2), 1, 5);
    p.wf = clamp(Math.round(2 + r() * 2.6), 1, 5);
    if (p.pos === 'GK') { p.sm = 1; }
    return st;
  }
  function cardStats(c) {
    const p = DB.byId[c.p];
    const st = statsOf(p), d = c.o - p.ovr;
    return st.map(function (v) { return clamp(v + d, 1, 99); });
  }
  const STN = ['RÝCH', 'STR', 'PAS', 'DRI', 'OBR', 'FYZ'];
  const STG = ['VÝS', 'CHY', 'KOP', 'REF', 'RÝC', 'POZ'];

  // ------------------------------------------------------------------
  //  RARITY / PROMO
  // ------------------------------------------------------------------
  const PROMO = [
    ['totw', 'Tím týždňa', '#16161a', '#3c3524', '#f1d57a', '#f1d57a', 1.1, 68, 90, 2, 5, 99, 10],
    ['ots', 'Na pozorovanie', '#12365e', '#2a7fd0', '#ffffff', '#a8dcff', 1.15, 68, 88, 3, 6, 99, 8],
    ['fs', 'Budúce hviezdy', '#4a1f8f', '#2fb4ff', '#ffffff', '#d3f0ff', 1.25, 55, 84, 4, 9, 23, 7],
    ['tots', 'Tím sezóny', '#0b2b66', '#1fb7c9', '#ffffff', '#f5e08a', 1.9, 76, 92, 4, 8, 99, 6],
    ['toty', 'Tím roka', '#051a4a', '#1647c4', '#f3e2a1', '#ffe27a', 2.3, 80, 93, 4, 8, 99, 2],
    ['foot', 'Footies', '#7a1fc7', '#ff8a1f', '#ffffff', '#ffe6bf', 1.9, 70, 90, 4, 8, 99, 5],
    ['hero', 'Hrdina', '#c46a0a', '#ffd34d', '#2b1a00', '#fff3c7', 1.55, 76, 90, 3, 5, 99, 5],
    ['wild', 'Zimné karty', '#12607a', '#9be7ff', '#04202b', '#ffffff', 1.35, 66, 86, 3, 7, 99, 6],
    ['show', 'Showdown', '#6a0f1f', '#ff4668', '#ffffff', '#ffd6dd', 1.3, 68, 88, 3, 6, 99, 6],
    ['thun', 'Thunderstruck', '#2c0b66', '#7b3dff', '#ffec6b', '#ffec6b', 1.45, 72, 90, 4, 7, 99, 5],
    ['cent', 'Centurions', '#10331d', '#2fd06a', '#f6f3c4', '#f6f3c4', 1.4, 70, 90, 3, 7, 99, 5],
    ['flash', 'Flashback', '#2f2f35', '#9d9aa8', '#ffffff', '#e8e6ef', 1.3, 70, 88, 3, 6, 99, 5],
    ['bday', 'Narodeniny', '#bf1d7a', '#ff8ee0', '#ffffff', '#fff0fa', 1.25, 66, 86, 3, 6, 99, 6],
    ['potm', 'Hráč mesiaca', '#0f2a44', '#33c4ff', '#ffffff', '#cfefff', 1.2, 68, 88, 2, 5, 99, 8],
    ['rec', 'Rekordér', '#5e3a00', '#ffb71a', '#fff7dd', '#fff7dd', 1.4, 72, 90, 3, 6, 99, 4],
    ['trail', 'Priekopníci', '#06483f', '#35e0b0', '#eafff8', '#eafff8', 1.25, 64, 86, 3, 7, 24, 5],
    ['rtk', 'Cesta do vyraďovačky', '#0b2c5c', '#37a2ff', '#ffffff', '#d6ecff', 1.35, 72, 90, 3, 6, 99, 5],
    ['fant', 'Fantasy', '#1d0b3b', '#d03fff', '#ffe8ff', '#ffe8ff', 1.5, 70, 90, 4, 8, 99, 4],
    ['tott', 'Tím turnaja', '#2b0707', '#f23a3a', '#ffe2a8', '#ffe2a8', 1.6, 74, 92, 4, 7, 99, 3],
    ['icon', 'Ikona', '#d8c79a', '#fff6d6', '#3a2d09', '#6a5416', 2.5, 0, 0, 0, 0, 99, 1]
  ];
  const RAR = {
    bc: { n: 'Bronz', a: '#7a4a21', b: '#c8884a', tx: '#2b1608', ac: '#3b2210', mult: 1, sp: 0 },
    br: { n: 'Bronz Rare', a: '#8a5426', b: '#e9a866', tx: '#2b1608', ac: '#4a2a12', mult: 1.12, sp: 0 },
    sc: { n: 'Striebro', a: '#6c7480', b: '#c9d0da', tx: '#1d2229', ac: '#2c333c', mult: 1, sp: 0 },
    sr: { n: 'Striebro Rare', a: '#7b8594', b: '#e9eef6', tx: '#1d2229', ac: '#38414d', mult: 1.12, sp: 0 },
    gc: { n: 'Zlato', a: '#a8841e', b: '#e6c75a', tx: '#2b2006', ac: '#3f2f08', mult: 1, sp: 0 },
    gr: { n: 'Zlato Rare', a: '#b8921c', b: '#ffe27a', tx: '#2b2006', ac: '#4a3708', mult: 1.12, sp: 0 }
  };
  PROMO.forEach(function (x) {
    RAR[x[0]] = { n: x[1], a: x[2], b: x[3], tx: x[4], ac: x[5], mult: x[6], sp: 1, min: x[7], max: x[8], b0: x[9], b1: x[10], age: x[11], w: x[12] };
  });
  const PROMO_KEYS = PROMO.map(function (x) { return x[0]; });

  function baseRar(ovr, rare) { return (ovr >= 75 ? 'g' : ovr >= 65 ? 's' : 'b') + (rare ? 'r' : 'c'); }
  function rareProb(ovr) { return ovr >= 75 ? 0.3 : ovr >= 65 ? 0.24 : 0.18; }

  // ------------------------------------------------------------------
  //  DATABÁZA HRÁČOV
  // ------------------------------------------------------------------
  const DB = { ready: false, players: [], byId: {}, byOvr: [], clubs: {}, clubNames: [], icons: [], gen: 0, real: 0 };

  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, ''); }
  function mapLeague(raw) {
    const x = String(raw || '').toLowerCase();
    if (!x) return null;
    if (/scot/.test(x)) return /championship/.test(x) ? 'SCO2' : /premiership/.test(x) ? 'SCO1' : null;
    if (/^premiership/.test(x)) return 'SCO1';
    if (/eredivisie/.test(x)) return 'NED1';
    if (/eerste/.test(x)) return 'NED2';
    if (/challenger/.test(x)) return 'BEL2';
    if (/(pro league|jupiler|first division a)/.test(x) && !/saudi|croatia|qatar|uae|emirates|adnoc|stars|iraq|egypt/.test(x)) return 'BEL1';
    if (/liga portugal 2|liga portugal ii|segunda liga|liga pro\b|liga sabseg|ledman/.test(x)) return 'POR2';
    if (/liga portugal|primeira liga|liga nos|liga bwin|liga betclic/.test(x)) return 'POR1';
    if (/s[uü]per lig\b|trendyol/.test(x)) return 'TUR1';
    if (/1\.? lig|tff|bank asya/.test(x)) return 'TUR2';
    if (/austri|swiss|russia|ukrain|egypt|saudi|greek|czech|polish|croat/.test(x)) return null;
    let n = null;
    try { if (typeof leagueName === 'function') n = leagueName(raw); } catch (e) { n = null; }
    const M = { 'Premier League': 'ENG1', 'Championship': 'ENG2', 'La Liga': 'ESP1', 'La Liga 2': 'ESP2', 'Serie A': 'ITA1', 'Serie B': 'ITA2', 'Bundesliga': 'GER1', 'Bundesliga 2': 'GER2', 'Ligue 1': 'FRA1', 'Ligue 2': 'FRA2' };
    if (n && M[n]) return M[n];
    if (n) return null;
    if (x === 'premier league') return 'ENG1';
    if (/championship/.test(x)) return 'ENG2';
    if (/la ?liga/.test(x)) return /hypermotion|smartbank|segunda|(la ?liga)\s*(2|ii)\b/.test(x) ? 'ESP2' : 'ESP1';
    if (/serie a/.test(x)) return 'ITA1';
    if (/serie b/.test(x)) return 'ITA2';
    if (/bundesliga/.test(x)) return /2|zweite/.test(x) ? 'GER2' : 'GER1';
    if (/ligue 2/.test(x)) return 'FRA2';
    if (/ligue 1/.test(x)) return 'FRA1';
    return null;
  }

  const ICONS = [
    ['Pelé', 'CAM', 98, 'BRA'], ['Diego Maradona', 'CAM', 97, 'ARG'], ['Ronaldo Nazário', 'ST', 96, 'BRA'], ['Zinedine Zidane', 'CAM', 96, 'FRA'], ['Franz Beckenbauer', 'CB', 96, 'GER'],
    ['Johan Cruyff', 'CF', 94, 'NED'], ['Marco van Basten', 'ST', 94, 'NED'], ['Lev Yashin', 'GK', 94, 'UKR'], ['Paolo Maldini', 'LB', 94, 'ITA'], ['Ronaldinho', 'CAM', 93, 'BRA'],
    ['Thierry Henry', 'ST', 93, 'FRA'], ['Eusébio', 'ST', 93, 'POR'], ['Ferenc Puskás', 'ST', 93, 'HUN'], ['Xavi', 'CM', 92, 'ESP'], ['Andrés Iniesta', 'CM', 92, 'ESP'],
    ['Gianluigi Buffon', 'GK', 92, 'ITA'], ['Franco Baresi', 'CB', 92, 'ITA'], ['Roberto Carlos', 'LB', 92, 'BRA'], ['Roberto Baggio', 'CAM', 92, 'ITA'], ['Zico', 'CAM', 92, 'BRA'],
    ['Rivaldo', 'LW', 92, 'BRA'], ['Cafu', 'RB', 91, 'BRA'], ['Andrea Pirlo', 'CDM', 91, 'ITA'], ['Kaká', 'CAM', 91, 'BRA'], ['Luís Figo', 'RW', 91, 'POR'],
    ['Didier Drogba', 'ST', 91, 'CIV'], ['Steven Gerrard', 'CM', 91, 'ENG'], ['Iker Casillas', 'GK', 91, 'ESP'], ['Frank Lampard', 'CM', 90, 'ENG'], ['David Beckham', 'RM', 90, 'ENG'],
    ['Patrick Vieira', 'CDM', 90, 'FRA'], ['Carles Puyol', 'CB', 90, 'ESP'], ['Samuel Eto\'o', 'ST', 90, 'CMR'], ['Pavel Nedvěd', 'LM', 89, 'CZE'], ['Michael Ballack', 'CM', 89, 'GER']
  ];

  function addPlayer(p) { DB.players.push(p); DB.byId[p.id] = p; }

  function buildDB(rows) {
    DB.players = []; DB.byId = {}; DB.clubs = {}; DB.icons = []; DB.gen = 0; DB.real = 0;
    const byClub = {};
    LGDEF.forEach(function (l) { byClub[l.k] = {}; });
    (rows || []).forEach(function (r) {
      const lg = mapLeague(r.league);
      if (!lg) return;
      const club = String(r.club || '').trim();
      const pos = normPos(r.pos);
      if (!club || !pos || !isFinite(r.ovr) || r.ovr < 30 || r.ovr > 99) return;
      const id = 'r' + r.id;
      if (DB.byId[id]) return;
      const alt = String(r.alt || '').split(/[,;|\/ ]+/).map(normPos).filter(function (x) { return x && x !== pos; }).slice(0, 3);
      const p = { id: id, name: r.name, club: club, lg: lg, t: LGBY[lg].t, pos: pos, alt: alt, age: r.age || 25, ovr: Math.round(r.ovr), nat: natFor(id, LGBY[lg].c) };
      (byClub[lg][club] = byClub[lg][club] || []).push(p);
    });
    LGDEF.forEach(function (l) {
      const have = [];
      Object.keys(byClub[l.k]).forEach(function (cn) {
        const arr = byClub[l.k][cn].sort(function (a, b) { return b.ovr - a.ovr; });
        if (arr.length < 11) return;
        have.push(cn);
        arr.slice(0, 30).forEach(function (p) { addPlayer(p); DB.real++; });
      });
      DB.clubs[l.k] = {};
      have.forEach(function (cn) { DB.clubs[l.k][cn] = []; });
      const haveN = have.map(norm);
      const missing = l.list.filter(function (cn) {
        const n = norm(cn);
        return !haveN.some(function (h) { return h === n || (n.length > 5 && (h.indexOf(n) >= 0 || n.indexOf(h) >= 0) && h.length > 5); });
      });
      const need = Math.max(0, l.size - have.length);
      missing.slice(0, need).forEach(function (cn) {
        const rank = l.list.indexOf(cn);
        genClub(l, cn, rank);
        DB.clubs[l.k][cn] = [];
      });
    });
    // ikony
    ICONS.forEach(function (x, i) {
      const p = { id: 'ic' + i, name: x[0], club: 'Ikony', lg: 'ICN', t: 0, pos: x[1], alt: [], age: 40, ovr: x[2], nat: x[3], icon: 1 };
      DB.icons.push(p); DB.byId[p.id] = p;
    });
    // indexy
    DB.byOvr = [];
    DB.players.forEach(function (p) {
      DB.clubs[p.lg][p.club] = DB.clubs[p.lg][p.club] || [];
      DB.clubs[p.lg][p.club].push(p);
      (DB.byOvr[p.ovr] = DB.byOvr[p.ovr] || []).push(p);
    });
    DB.clubNames = [];
    Object.keys(DB.clubs).forEach(function (lk) { Object.keys(DB.clubs[lk]).forEach(function (cn) { DB.clubNames.push({ lg: lk, club: cn }); }); });
    DB.ready = true;
    BUCKETS = {};
  }

  const SQ = 'GK GK CB CB CB CB LB LB RB RB CDM CDM CM CM CM CAM CAM LM RM LW RW ST ST ST'.split(' ');
  function genClub(l, cn, rank) {
    const r = sr('gc|' + l.k + '|' + cn);
    const base = l.str + 7 - rank * (14 / Math.max(1, l.size - 1));
    const cnat = l.c;
    SQ.forEach(function (pos, i) {
      const star = i < 14 || pos === 'ST' || pos === 'GK';
      const ovr = clamp(Math.round(base + (star ? 1.5 : -5) + (r() + r() + r() - 1.5) * 5), 38, 90);
      const id = 'g' + l.k + '-' + rank + '-' + i;
      const nat = natFor(id, cnat);
      const alt = [];
      if (pos === 'CM' && r() < 0.4) alt.push('CDM'); if (pos === 'CAM' && r() < 0.4) alt.push('CM'); if (pos === 'LW' && r() < 0.4) alt.push('ST');
      if (pos === 'ST' && r() < 0.3) alt.push('CF'); if (pos === 'LB' && r() < 0.3) alt.push('LWB'); if (pos === 'RB' && r() < 0.3) alt.push('RWB');
      addPlayer({ id: id, name: genName(nat, r), club: cn, lg: l.k, t: l.t, pos: pos, alt: alt, age: 17 + Math.floor(r() * 20), ovr: ovr, nat: nat, gen: 1 });
      DB.gen++;
    });
  }

  // ------------------------------------------------------------------
  //  CENY
  // ------------------------------------------------------------------
  const ANCH = [[40, 80], [50, 120], [55, 150], [60, 200], [65, 260], [70, 360], [72, 420], [75, 500], [77, 650], [78, 750], [79, 900], [80, 1200], [82, 2200], [83, 3000], [84, 4200], [85, 5800], [86, 8200], [87, 11500], [88, 17000], [89, 26000], [90, 40000], [91, 65000], [92, 100000], [93, 160000], [94, 250000], [95, 400000], [96, 650000], [97, 1000000], [98, 1700000], [99, 3000000]];
  function basePrice(o) {
    if (o <= ANCH[0][0]) return ANCH[0][1];
    for (let i = 1; i < ANCH.length; i++) {
      if (o <= ANCH[i][0]) {
        const a = ANCH[i - 1], b = ANCH[i], t = (o - a[0]) / (b[0] - a[0]);
        return Math.exp(Math.log(a[1]) + (Math.log(b[1]) - Math.log(a[1])) * t);
      }
    }
    return ANCH[ANCH.length - 1][1];
  }
  const POSF = { ST: 1.1, CF: 1.08, LW: 1.08, RW: 1.08, CAM: 1.08, CM: 1.0, LM: 1.0, RM: 1.0, CDM: 0.98, LB: 0.93, RB: 0.93, LWB: 0.95, RWB: 0.95, CB: 0.95, GK: 0.82 };
  function roundNice(n) {
    if (n < 1000) return Math.max(150, Math.round(n / 50) * 50);
    if (n < 10000) return Math.round(n / 100) * 100;
    if (n < 100000) return Math.round(n / 500) * 500;
    if (n < 1000000) return Math.round(n / 1000) * 1000;
    return Math.round(n / 10000) * 10000;
  }
  function statFactor(c, p) {
    const st = cardStats(c);
    const key = p.pos === 'GK' ? (st[0] + st[1] + st[3]) / 3
      : SG[p.pos] === 'A' ? st[0] * 0.3 + st[1] * 0.35 + st[3] * 0.35
      : SG[p.pos] === 'M' ? st[2] * 0.4 + st[3] * 0.3 + st[0] * 0.15 + st[1] * 0.15
      : st[4] * 0.45 + st[5] * 0.3 + st[0] * 0.25;
    const d = clamp(key - c.o, -9, 9);
    let f = 1 + d * 0.018;
    f *= 1 + (num(p.sm) - 3) * 0.025 + (num(p.wf) - 3) * 0.012;
    return f;
  }
  let S = null;
  function cardPrice(c) {
    const p = DB.byId[c.p];
    if (!p) return 150;
    statsOf(p);
    const rm = RAR[c.r] ? RAR[c.r].mult : 1;
    const mod = (S && S.mk && S.mk.mod[c.p]) || 1;
    return roundNice(basePrice(c.o) * statFactor(c, p) * (POSF[p.pos] || 1) * rm * mod);
  }
  function sellValue(c) { return Math.max(100, Math.floor(cardPrice(c) * 0.95)); }
  let BUCKETS = {};

  // ------------------------------------------------------------------
  //  CHÉMIA A RATING
  // ------------------------------------------------------------------
  const FORMS = {
    '4-3-3': [['GK'], ['LB', 'CB', 'CB', 'RB'], ['CM', 'CDM', 'CM'], ['LW', 'ST', 'RW']],
    '4-2-3-1': [['GK'], ['LB', 'CB', 'CB', 'RB'], ['CDM', 'CDM'], ['LW', 'CAM', 'RW'], ['ST']],
    '4-4-2': [['GK'], ['LB', 'CB', 'CB', 'RB'], ['LM', 'CM', 'CM', 'RM'], ['ST', 'ST']],
    '4-1-4-1': [['GK'], ['LB', 'CB', 'CB', 'RB'], ['CDM'], ['LM', 'CM', 'CM', 'RM'], ['ST']],
    '4-3-2-1': [['GK'], ['LB', 'CB', 'CB', 'RB'], ['CM', 'CDM', 'CM'], ['CAM', 'CAM'], ['ST']],
    '4-2-2-2': [['GK'], ['LB', 'CB', 'CB', 'RB'], ['CDM', 'CDM'], ['CAM', 'CAM'], ['ST', 'ST']],
    '3-4-3': [['GK'], ['CB', 'CB', 'CB'], ['LM', 'CM', 'CM', 'RM'], ['LW', 'ST', 'RW']],
    '3-5-2': [['GK'], ['CB', 'CB', 'CB'], ['LWB', 'CM', 'CDM', 'CM', 'RWB'], ['ST', 'ST']],
    '5-3-2': [['GK'], ['LB', 'CB', 'CB', 'CB', 'RB'], ['CM', 'CM', 'CM'], ['ST', 'ST']],
    '5-2-3': [['GK'], ['LB', 'CB', 'CB', 'CB', 'RB'], ['CM', 'CM'], ['LW', 'ST', 'RW']],
    '4-5-1': [['GK'], ['LB', 'CB', 'CB', 'RB'], ['LM', 'CM', 'CDM', 'CM', 'RM'], ['ST']],
    '4-1-2-1-2': [['GK'], ['LB', 'CB', 'CB', 'RB'], ['CDM'], ['CM', 'CM'], ['CAM'], ['ST', 'ST']]
  };
  const FORM_KEYS = Object.keys(FORMS);
  function slotsOf(f) { return [].concat.apply([], FORMS[f] || FORMS['4-3-3']); }

  function fitInfo(slot, p) {
    const ps = [p.pos].concat(p.alt || []);
    const ok = EQ[slot] || [slot];
    for (let i = 0; i < ps.length; i++) if (ok.indexOf(ps[i]) >= 0) return { ok: true, pen: 0 };
    const sg = SG[slot];
    if (sg === 'G' || SG[p.pos] === 'G') return { ok: false, pen: 30 };
    if (ps.some(function (x) { return SG[x] === sg; })) return { ok: false, pen: 3 };
    const a = SG[p.pos];
    if ((a === 'M' && (sg === 'D' || sg === 'A')) || ((a === 'D' || a === 'A') && sg === 'M')) return { ok: false, pen: 6 };
    return { ok: false, pen: 12 };
  }
  function clubPts(n) { return n >= 7 ? 3 : n >= 4 ? 2 : n >= 2 ? 1 : 0; }
  function natPts(n) { return n >= 8 ? 3 : n >= 5 ? 2 : n >= 2 ? 1 : 0; }
  function lgPts(n) { return n >= 8 ? 3 : n >= 5 ? 2 : n >= 3 ? 1 : 0; }

  // cards: pole kariet (alebo null) v poradí slotov; slots: pozície; vracia chémiu
  function chemCalc(cards, slots, ignorePos) {
    const cc = {}, nc = {}, lc = {};
    cards.forEach(function (c) {
      if (!c) return;
      const p = DB.byId[c.p];
      const isI = c.r === 'icon', isH = c.r === 'hero';
      cc[p.club] = (cc[p.club] || 0) + 1;
      nc[p.nat] = (nc[p.nat] || 0) + (isI ? 2 : 1);
      lc[p.lg] = (lc[p.lg] || 0) + (isH ? 2 : 1);
      if (isI) lc[p.lg] += 1;
    });
    let total = 0;
    const per = cards.map(function (c, i) {
      if (!c) return { chem: 0, pen: 40, ok: false };
      const p = DB.byId[c.p];
      const f = ignorePos ? { ok: true, pen: 0 } : fitInfo(slots[i], p);
      let ch = 0;
      if (f.ok || ignorePos) {
        ch = clubPts(c.r === 'icon' ? 3 : cc[p.club] || 0) + natPts(nc[p.nat] || 0) + lgPts(lc[p.lg] || 0);
        if (c.r === 'icon' || c.r === 'hero') ch = 3;
        ch = Math.min(3, ch);
      }
      total += ch;
      return { chem: ch, pen: f.pen, ok: f.ok };
    });
    return { per: per, pct: Math.min(100, Math.round(total / (3 * Math.max(1, cards.length)) * 100)), total: total };
  }
  function teamRating(cards) {
    const os = cards.filter(Boolean).map(function (c) { return c.o; });
    if (!os.length) return 0;
    const n = os.length;
    const avg = os.reduce(function (a, b) { return a + b; }, 0) / n;
    let ex = 0;
    os.forEach(function (o) { if (o > avg) ex += o - avg; });
    return Math.round((avg * n + ex) / n);
  }
  function effOf(c, ch) { return c.o + (ch.chem - 1.5) * 1.2 - ch.pen; }

  // ------------------------------------------------------------------
  //  STAV A ULOŽENIE
  // ------------------------------------------------------------------
  function freshState() {
    return {
      v: 1, coins: 6000, pts: 50, uid: 1, started: Date.now(),
      club: { name: 'Môj klub FC', badge: 0, c1: '#e63946', c2: '#ffffff', pat: 0 },
      cards: [], form: '4-3-3', lineup: [], bench: [], inbox: [], pick: null,
      mk: { day: 0, mod: {}, spec: [] },
      sbc: { done: {}, dk: 0, wk: 0 },
      div: { lvl: 10, g: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, seasons: 0, best: 10, hist: [] },
      draft: null,
      st: { played: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, packs: 0, sold: 0, bought: 0, sbc: 0, drafts: 0, dbest: 0, earned: 0, spent: 0 },
      obj: { dk: 0, p: {}, cl: {}, ms: {} },
      seed: Math.floor(Math.random() * 1e6)
    };
  }
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  function loadState() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const o = JSON.parse(raw);
      if (!o || o.v !== 1 || !Array.isArray(o.cards)) return null;
      const f = freshState();
      Object.keys(f).forEach(function (k) {
        if (o[k] == null) o[k] = f[k];
        else if (f[k] && typeof f[k] === 'object' && !Array.isArray(f[k])) o[k] = Object.assign({}, f[k], o[k]);
      });
      o.cards = o.cards.filter(function (c) { return c && DB.byId[c.p]; });
      return o;
    } catch (e) { return null; }
  }
  function dayKey() { return Math.floor(Date.now() / 864e5); }
  function weekKey() { return Math.floor((Date.now() / 864e5 + 3) / 7); }

  function addCard(c) { const x = { u: S.uid++, p: c.p, r: c.r, o: c.o }; S.cards.push(x); if (S.obj) noteCard(x); return x; }
  function cardByU(u) { for (let i = 0; i < S.cards.length; i++) if (S.cards[i].u === u) return S.cards[i]; return null; }
  function usedSet() { const s = {}; S.lineup.concat(S.bench).forEach(function (u) { if (u) s[u] = 1; }); return s; }
  function removeCards(us) {
    const m = {}; us.forEach(function (u) { m[u] = 1; });
    S.cards = S.cards.filter(function (c) { return !m[c.u]; });
    S.lineup = S.lineup.map(function (u) { return m[u] ? 0 : u; });
    S.bench = S.bench.map(function (u) { return m[u] ? 0 : u; });
  }
  function addCoins(n) { n = Math.round(n); S.coins += n; if (n > 0) S.st.earned += n; }
  function spendCoins(n) { n = Math.round(n); if (S.coins < n) return false; S.coins -= n; S.st.spent += n; return true; }

  // ------------------------------------------------------------------
  //  GENERÁTOR KARIET A BALÍČKOV
  // ------------------------------------------------------------------
  function bucketsFor(f) {
    f = f || {};
    const key = (f.lg || '') + '|' + (f.nat || '') + '|' + (f.pos || '') + '|' + (f.grp || '') + '|' + (f.age || '');
    if (BUCKETS[key]) return BUCKETS[key];
    let list = DB.players;
    if (f.lg || f.nat || f.pos || f.grp || f.age) {
      list = list.filter(function (p) {
        return (!f.lg || p.lg === f.lg) && (!f.nat || p.nat === f.nat) && (!f.pos || p.pos === f.pos || p.alt.indexOf(f.pos) >= 0) && (!f.grp || SG[p.pos] === f.grp) && (!f.age || p.age <= f.age);
      });
    }
    const arr = [];
    list.forEach(function (p) { (arr[p.ovr] = arr[p.ovr] || []).push(p); });
    BUCKETS[key] = arr;
    return arr;
  }
  function drawPlayer(lo, hi, k, f, r, depth) {
    depth = depth || 0;
    lo = clamp(Math.round(lo), 30, 99); hi = clamp(Math.round(hi), lo, 99);
    const b = bucketsFor(f);
    const w = []; let tot = 0;
    for (let o = lo; o <= hi; o++) { const n = b[o] ? b[o].length : 0; const x = n * Math.exp(-k * (o - lo)); w[o] = x; tot += x; }
    if (tot <= 0) {
      if (depth < 12) return drawPlayer(lo - 2, hi + 2, k, f, r, depth + 1);
      if (f && (f.lg || f.nat || f.pos || f.grp || f.age)) return drawPlayer(lo, hi, k, null, r, depth + 1);
      return DB.players[Math.floor(r() * DB.players.length)];
    }
    let y = r() * tot;
    for (let o = lo; o <= hi; o++) { y -= w[o] || 0; if (y <= 0 && b[o]) return b[o][Math.floor(r() * b[o].length)]; }
    for (let o = hi; o >= lo; o--) if (b[o]) return b[o][0];
    return DB.players[0];
  }
  function mkBase(p, rare, r) {
    if (rare == null) rare = r() < rareProb(p.ovr);
    return { p: p.id, r: baseRar(p.ovr, !!rare), o: p.ovr };
  }
  function drawPromo(key, o, r) {
    o = o || {};
    if (key === 'any') {
      const ks = PROMO_KEYS.filter(function (k) { return k !== 'icon'; });
      const tw = ks.reduce(function (a, k) { return a + RAR[k].w; }, 0);
      let y = r() * tw; key = ks[0];
      for (let i = 0; i < ks.length; i++) { y -= RAR[ks[i]].w; if (y <= 0) { key = ks[i]; break; } }
    }
    const R = RAR[key];
    if (key === 'icon') {
      const min = o.min || 0, w = [];
      let tot = 0;
      DB.icons.forEach(function (p, i) { const x = (p.ovr >= min - 2 ? 1 : 0.02) * Math.exp(-0.38 * (p.ovr - 89)); w[i] = x; tot += x; });
      let y = r() * tot, idx = 0;
      for (let i = 0; i < w.length; i++) { y -= w[i]; if (y <= 0) { idx = i; break; } }
      const p = DB.icons[idx];
      return { p: p.id, r: 'icon', o: p.ovr };
    }
    const b = ri(R.b0, R.b1, r);
    let lo = Math.max(R.min, (o.min || 0) - R.b1), hi = R.max;
    if (key === 'hero') { lo = Math.max(lo, 76); }
    let c = null;
    for (let t = 0; t < 8; t++) {
      const p = drawPlayer(lo, hi, 0.18, R.age < 99 ? { age: R.age } : (o.f || null), r);
      c = { p: p.id, r: key, o: Math.min(99, p.ovr + b + (t > 3 ? 2 : 0)) };
      if (!o.min || c.o >= o.min) break;
    }
    if (o.min && c.o < o.min) c.o = Math.min(99, o.min);
    return c;
  }
  function genCard(sp, r) {
    r = r || Math.random;
    const k = sp[0], o = sp[2] || {};
    if (k === 'p') return drawPromo(o.key || 'any', o, r);
    let kind = k;
    if (k === 'a') { const x = r(); kind = x < 0.45 ? 'b' : x < 0.8 ? 's' : 'g'; }
    let lo, hi, kk;
    if (kind === 'b') { lo = o.min || 45; hi = o.max || 64; kk = 0.03; }
    else if (kind === 's') { lo = o.min || 65; hi = o.max || 74; kk = 0.1; }
    else { lo = o.min || 75; hi = o.max || 99; kk = lo >= 83 ? 0.5 : lo >= 80 ? 0.4 : 0.3; }
    const p = drawPlayer(lo, hi, kk, o.f || null, r);
    return mkBase(p, o.rare === 1 ? true : o.rare === 0 ? false : null, r);
  }

  // ------------------------------------------------------------------
  //  DEFINÍCIE BALÍČKOV
  // ------------------------------------------------------------------
  const PACKS = [];
  const PACKBY = {};
  function addPack(d) { d.cur = d.cur || 'c'; PACKS.push(d); PACKBY[d.id] = d; return d; }
  const BASICS = [
    ['bronze', 'Bronzový balíček', 400, [['b', 3, {}]]],
    ['bronzeP', 'Prémiový bronzový', 1500, [['b', 4, { rare: 1 }]]],
    ['bronzeJ', 'Jumbo bronzový', 1100, [['b', 7, {}]]],
    ['silver', 'Strieborný balíček', 2000, [['s', 3, {}]]],
    ['silverP', 'Prémiový strieborný', 3200, [['s', 4, { rare: 1 }]]],
    ['silverJ', 'Jumbo strieborný', 4200, [['s', 7, {}]]],
    ['mixed', 'Zmiešaný balíček', 2500, [['a', 5, {}]]],
    ['rare', 'Rare balíček', 4500, [['a', 4, { rare: 1 }]]],
    ['mixedP', 'Prémiový zmiešaný', 6000, [['a', 6, { rare: 1 }]]],
    ['gold', 'Zlatý balíček', 4500, [['g', 4, {}]]],
    ['goldP', 'Prémiový zlatý', 7500, [['g', 5, { rare: 1 }]]],
    ['goldR', 'Rare zlatý', 11000, [['g', 6, { rare: 1 }], ['g', 1, { min: 80, rare: 1 }]]],
    ['goldJ', 'Jumbo zlatý', 9000, [['g', 9, {}]]],
    ['goldJP', 'Jumbo prémiový zlatý', 15000, [['g', 10, { rare: 1 }]]],
    ['prime', 'Prime zlatý', 8000, [['g', 3, { min: 78 }]]],
    ['primeP', 'Prime prémiový', 14000, [['g', 3, { min: 80, rare: 1 }]]],
    ['mega', 'Mega balíček', 40000, [['g', 12, { rare: 1 }], ['g', 1, { min: 82, rare: 1 }]]],
    ['ultimate', 'Ultimátny balíček', 90000, [['g', 16, { rare: 1 }], ['g', 2, { min: 83, rare: 1 }], ['p', 1, { key: 'any', min: 80 }]]]
  ];
  BASICS.forEach(function (b) { addPack({ id: b[0], sec: 'basic', n: b[1], c: 0, mul: 1.35, slots: b[3], pick: 0 }); });

  // pick balíčky
  [[83, 5], [84, 5], [85, 5], [86, 3], [87, 3], [88, 3], [89, 3], [90, 3]].forEach(function (x) {
    addPack({ id: 'pick' + x[0], sec: 'pick', n: x[0] + '+ výber hráča', c: 0, mul: 1.2, slots: [['g', x[1], { min: x[0], rare: 1 }]], pick: 1 });
  });
  addPack({ id: 'pickGold', sec: 'pick', n: 'Rare zlatý – výber', c: 0, mul: 1.2, slots: [['g', 5, { rare: 1 }]], pick: 1 });
  addPack({ id: 'pickPrime', sec: 'pick', n: 'Prime zlatý – výber', c: 0, mul: 1.2, slots: [['g', 5, { min: 78, rare: 1 }]], pick: 1 });
  addPack({ id: 'pickMix', sec: 'pick', n: 'Zmiešaný hráč – výber', c: 0, mul: 1.25, slots: [['a', 5, {}]], pick: 1 });
  addPack({ id: 'pickUpg', sec: 'pick', n: 'Zlatý upgrade – výber', c: 0, mul: 1.25, slots: [['g', 3, { min: 75 }]], pick: 1 });
  [['G', 'Brankári'], ['D', 'Obrancovia'], ['M', 'Stredopoliari'], ['A', 'Útočníci']].forEach(function (x) {
    addPack({ id: 'pickG' + x[0], sec: 'pick', n: x[1] + ' 80+ – výber', c: 0, mul: 1.2, slots: [['g', 5, { min: 80, f: { grp: x[0] } }]], pick: 1 });
  });
  LGDEF.filter(function (l) { return l.t === 1; }).forEach(function (l) {
    addPack({ id: 'pickL' + l.k, sec: 'pick', n: l.n + ' 80+ – výber', c: 0, mul: 1.2, slots: [['g', 5, { min: 80, f: { lg: l.k } }]], pick: 1 });
  });
  const NATN = { ENG: 'Anglicko', ESP: 'Španielsko', FRA: 'Francúzsko', GER: 'Nemecko', ITA: 'Taliansko', POR: 'Portugalsko', NED: 'Holandsko', BRA: 'Brazília', ARG: 'Argentína', BEL: 'Belgicko', CRO: 'Chorvátsko', TUR: 'Turecko', SCO: 'Škótsko', URU: 'Uruguaj', COL: 'Kolumbia', SEN: 'Senegal', MAR: 'Maroko', NGA: 'Nigéria', GHA: 'Ghana', CIV: 'Pobrežie Slonoviny', JPN: 'Japonsko', KOR: 'Južná Kórea', USA: 'USA', MEX: 'Mexiko', POL: 'Poľsko', DEN: 'Dánsko', SWE: 'Švédsko', NOR: 'Nórsko', SUI: 'Švajčiarsko', AUT: 'Rakúsko', SRB: 'Srbsko', CZE: 'Česko', SVK: 'Slovensko', WAL: 'Wales', IRL: 'Írsko', UKR: 'Ukrajina', GRE: 'Grécko', ALG: 'Alžírsko', CMR: 'Kamerun', EGY: 'Egypt', HUN: 'Maďarsko' };
  ['ENG', 'ESP', 'FRA', 'GER', 'ITA', 'POR', 'NED', 'BRA', 'ARG', 'BEL'].forEach(function (nt) {
    addPack({ id: 'pickN' + nt, sec: 'pick', n: NATN[nt] + ' 80+ – výber', c: 0, mul: 1.2, slots: [['g', 5, { min: 80, f: { nat: nt } }]], pick: 1 });
  });
  PROMO.forEach(function (x) {
    const k = x[0], nm = x[1];
    addPack({ id: 'pickP' + k, sec: 'pick', n: nm + ' – výber', c: 0, mul: 1.2, slots: [['p', k === 'icon' ? 3 : 5, { key: k, min: k === 'icon' ? 88 : 80 }]], pick: 1 });
  });

  // promo balíčky: garantovaný rating
  [[81, 1], [82, 1], [83, 1], [84, 1], [85, 1], [86, 1], [87, 1], [88, 1], [89, 1], [90, 1], [83, 2], [84, 2], [85, 2], [86, 2], [83, 3], [84, 3], [85, 3], [82, 5], [83, 5], [84, 5], [85, 5], [83, 10], [87, 3]].forEach(function (x) {
    addPack({ id: 'gu' + x[0] + '_' + x[1], sec: 'promo', n: (x[1] > 1 ? x[1] + '× ' : '') + x[0] + '+ hráč' + (x[1] > 1 ? 'i' : ''), grp: 'Garantovaný rating', c: 0, mul: 1.3, slots: [['g', x[1], { min: x[0], rare: 1 }], ['g', x[1] > 3 ? 3 : 2, {}]], pick: 0 });
  });
  // promo edície
  PROMO.forEach(function (x) {
    const k = x[0], nm = x[1];
    const m1 = k === 'icon' ? 86 : 78, m2 = k === 'icon' ? 88 : 80, m3 = k === 'icon' ? 90 : 83;
    addPack({ id: 'pr_' + k + '_s', sec: 'promo', n: nm + ' – štandard', grp: nm, c: 0, mul: 1.3, slots: [['p', 1, { key: k, min: m1 }], ['g', 3, {}]], pick: 0 });
    addPack({ id: 'pr_' + k + '_p', sec: 'promo', n: nm + ' – prémium', grp: nm, c: 0, mul: 1.3, slots: [['p', 2, { key: k, min: m2 }], ['g', 4, { rare: 1 }]], pick: 0 });
    addPack({ id: 'pr_' + k + '_m', sec: 'promo', n: nm + ' – mega', grp: nm, c: 0, mul: 1.3, slots: [['p', 3, { key: k, min: m3 }], ['g', 6, { rare: 1 }]], pick: 0 });
  });
  // za body
  const PTS_IDS = ['goldP', 'goldR', 'goldJP', 'primeP', 'mega', 'ultimate', 'pick83', 'pick84', 'pick85', 'pick86', 'pickPrime', 'pickPtotw', 'pickPhero', 'pickPicon', 'gu83_3', 'gu85_2', 'pr_totw_p', 'pr_tots_s', 'pr_foot_s', 'pr_hero_s'];

  function slotsCount(d) { return d.slots.reduce(function (a, s) { return a + s[1]; }, 0); }
  function simPack(d, r) {
    const cards = [];
    d.slots.forEach(function (s) { for (let i = 0; i < s[1]; i++) cards.push(genCard(s, r)); });
    return cards;
  }
  let COSTS_READY = false;
  function computeCosts() {
    if (COSTS_READY || !DB.ready) return;
    S && S.mk && 0;
    const keepMod = S && S.mk ? S.mk.mod : null;
    if (S && S.mk) S.mk.mod = {};
    PACKS.forEach(function (d) {
      const fixed = !!d.c;
      const r = sr('ev|' + d.id), N = 90;
      let tot = 0, h85 = 0, h90 = 0;
      for (let i = 0; i < N; i++) {
        const cards = simPack(d, r);
        const pr = cards.map(cardPrice);
        tot += d.pick ? Math.max.apply(null, pr) : pr.reduce(function (a, b) { return a + b; }, 0);
        const mx = Math.max.apply(null, cards.map(function (c) { return c.o; }));
        if (mx >= 85) h85++; if (mx >= 90) h90++;
      }
      d.ev = tot / N; d.p85 = h85 / N; d.p90 = h90 / N;
      if (!fixed) d.c = Math.max(400, roundNice(d.ev * (d.mul || 1.15)));
    });
    if (S && S.mk && keepMod) S.mk.mod = keepMod;
    PACKS.forEach(function (d) { d.pc = Math.max(10, Math.round(d.c / 100)); });
    COSTS_READY = true;
  }
  function packCost(d, cur) { computeCosts(); return cur === 'p' ? d.pc : d.c; }

  function openPackDef(d) {
    const cards = simPack(d, Math.random);
    return cards;
  }
  function grantPack(id) { S.inbox.push({ id: id, t: Date.now() }); }

  // ------------------------------------------------------------------
  //  TRH
  // ------------------------------------------------------------------
  function rareFlag(p) { return det(p.id + '|rr') < rareProb(p.ovr); }
  function refreshSpecials(full) {
    const r = Math.random;
    const keep = full ? [] : S.mk.spec.filter(function () { return r() > 0.3; });
    while (keep.length < 56) {
      const c = drawPromo('any', { min: 0 }, r);
      if (keep.some(function (x) { return x.p === c.p && x.r === c.r; })) continue;
      keep.push(c);
    }
    S.mk.spec = keep;
  }
  function marketDrift() {
    S.mk.day++;
    const r = Math.random;
    for (let i = 0; i < 40; i++) {
      const p = DB.players[Math.floor(r() * DB.players.length)];
      const m = S.mk.mod[p.id] || 1;
      S.mk.mod[p.id] = clamp(m * (1 + (r() - 0.5) * 0.1) + (1 - m) * 0.06, 0.82, 1.3);
    }
    if (S.mk.day % 3 === 0) refreshSpecials(false);
  }
  function nudge(pid, d) { const m = S.mk.mod[pid] || 1; S.mk.mod[pid] = clamp(m + d, 0.82, 1.3); }

  function marketSearch(f) {
    const out = [];
    const q = norm(f.q || '');
    const want = f.rar || '';
    function consider(c) {
      const p = DB.byId[c.p];
      if (f.lg && p.lg !== f.lg) return;
      if (f.nat && p.nat !== f.nat) return;
      if (f.pos && p.pos !== f.pos && p.alt.indexOf(f.pos) < 0) return;
      if (f.club && p.club !== f.club) return;
      if (c.o < (f.omin || 0) || c.o > (f.omax || 99)) return;
      if (q && norm(p.name).indexOf(q) < 0 && norm(p.club).indexOf(q) < 0) return;
      const sp = RAR[c.r].sp;
      if (want === 'common' && (sp || c.r.charAt(1) !== 'c')) return;
      if (want === 'rare' && (sp || c.r.charAt(1) !== 'r')) return;
      if (want === 'special' && !sp) return;
      if (want && want.indexOf('sp:') === 0 && c.r !== want.slice(3)) return;
      if (want === 'bronze' && c.r.charAt(0) !== 'b') return;
      if (want === 'silver' && c.r.charAt(0) !== 's') return;
      if (want === 'gold' && c.r.charAt(0) !== 'g') return;
      const price = cardPrice(c);
      if (price < (f.pmin || 0) || price > (f.pmax || 1e12)) return;
      out.push({ c: c, price: price });
    }
    if (want !== 'special' && want.indexOf('sp:') !== 0) {
      const own = {};
      DB.players.forEach(function (p) {
        if (f.lg && p.lg !== f.lg) return;
        if (f.nat && p.nat !== f.nat) return;
        if (p.ovr < (f.omin || 0) || p.ovr > (f.omax || 99)) return;
        if (f.pos && p.pos !== f.pos && p.alt.indexOf(f.pos) < 0) return;
        if (f.club && p.club !== f.club) return;
        consider({ p: p.id, r: baseRar(p.ovr, rareFlag(p)), o: p.ovr });
      });
    }
    S.mk.spec.forEach(function (c, i) { c.i = i; consider(c); });
    const sort = f.sort || 'pa';
    out.sort(function (a, b) {
      if (sort === 'pa') return a.price - b.price || b.c.o - a.c.o;
      if (sort === 'pd') return b.price - a.price || b.c.o - a.c.o;
      if (sort === 'od') return b.c.o - a.c.o || b.price - a.price;
      if (sort === 'oa') return a.c.o - b.c.o || a.price - b.price;
      return DB.byId[a.c.p].name.localeCompare(DB.byId[b.c.p].name);
    });
    return out;
  }
  function buyListing(c, price) {
    if (!spendCoins(price)) return null;
    const x = addCard(c);
    if (RAR[c.r].sp) { S.mk.spec = S.mk.spec.filter(function (y) { return !(y.p === c.p && y.r === c.r && y.o === c.o); }); }
    nudge(c.p, 0.01);
    S.st.bought++;
    objAdd('buy', 1);
    return x;
  }
  function sellCards(us) {
    let sum = 0;
    us.forEach(function (u) {
      const c = cardByU(u);
      if (!c) return;
      sum += sellValue(c);
      nudge(c.p, -0.008);
    });
    removeCards(us);
    addCoins(sum);
    S.st.sold += us.length;
    objAdd('sell', us.length);
    return sum;
  }

  // ------------------------------------------------------------------
  //  ZOSTAVA, AUTO-VÝBER
  // ------------------------------------------------------------------
  function lineupCards() { return slotsOf(S.form).map(function (s, i) { return S.lineup[i] ? cardByU(S.lineup[i]) : null; }); }
  function teamInfo(cards, slots) {
    const ch = chemCalc(cards, slots, false);
    const effs = cards.map(function (c, i) { return c ? effOf(c, ch.per[i]) : 38; });
    return { cards: cards, slots: slots, ch: ch, effs: effs, rating: teamRating(cards), full: cards.every(Boolean), lines: lineEffs(effs, slots) };
  }
  function lineEffs(effs, slots) {
    const s = { G: [], D: [], M: [], A: [] };
    effs.forEach(function (e, i) { s[SG[slots[i]] || 'M'].push(e); });
    const av = function (a, d) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : d; };
    const M = av(s.M, 50);
    return { G: av(s.G, 40), D: av(s.D, M), M: M, A: av(s.A, M) };
  }
  function myTeamInfo() { return teamInfo(lineupCards(), slotsOf(S.form)); }

  function fixLineup() {
    const n = slotsOf(S.form).length;
    const ok = {}; S.cards.forEach(function (c) { ok[c.u] = 1; });
    const seen = {};
    S.lineup = (S.lineup || []).slice(0, n).map(function (u) { if (!u || !ok[u] || seen[u]) return 0; seen[u] = 1; return u; });
    while (S.lineup.length < n) S.lineup.push(0);
    S.bench = (S.bench || []).slice(0, 7).map(function (u) { if (!u || !ok[u] || seen[u]) return 0; seen[u] = 1; return u; });
    while (S.bench.length < 7) S.bench.push(0);
  }

  function autoBuild(form, pool, mode) {
    const slots = slotsOf(form);
    const order = slots.map(function (s, i) { return i; }).sort(function (a, b) { return (slots[a] === 'GK' ? -1 : 0) - (slots[b] === 'GK' ? -1 : 0); });
    const anchors = [null];
    if (mode === 'chem') {
      const lc = {}, nc = {};
      pool.slice().sort(function (a, b) { return b.o - a.o; }).slice(0, 90).forEach(function (c) { const p = DB.byId[c.p]; lc[p.lg] = (lc[p.lg] || 0) + 1; nc[p.nat] = (nc[p.nat] || 0) + 1; });
      Object.keys(lc).sort(function (a, b) { return lc[b] - lc[a]; }).slice(0, 3).forEach(function (k) { anchors.push({ lg: k }); });
      Object.keys(nc).sort(function (a, b) { return nc[b] - nc[a]; }).slice(0, 3).forEach(function (k) { anchors.push({ nat: k }); });
    }
    let best = null, bestM = -1e9;
    anchors.forEach(function (an) {
      const used = {}, res = Array(slots.length).fill(null);
      const cnt = { club: {}, lg: {}, nat: {} };
      if (an && an.lg) cnt.lg[an.lg] = 2; if (an && an.nat) cnt.nat[an.nat] = 2;
      order.forEach(function (i) {
        let bc = null, bs = -1e9;
        for (let j = 0; j < pool.length; j++) {
          const c = pool[j];
          if (used[c.u]) continue;
          const p = DB.byId[c.p], f = fitInfo(slots[i], p);
          let sc = c.o - f.pen * 1.6;
          if (mode === 'chem' && f.ok) sc += 0.9 * Math.min(cnt.club[p.club] || 0, 3) + 0.7 * Math.min(cnt.lg[p.lg] || 0, 5) + 0.7 * Math.min(cnt.nat[p.nat] || 0, 5);
          if (sc > bs) { bs = sc; bc = c; }
        }
        if (bc) { used[bc.u] = 1; res[i] = bc; const p = DB.byId[bc.p]; cnt.club[p.club] = (cnt.club[p.club] || 0) + 1; cnt.lg[p.lg] = (cnt.lg[p.lg] || 0) + 1; cnt.nat[p.nat] = (cnt.nat[p.nat] || 0) + 1; }
      });
      const ti = teamInfo(res, slots);
      const m = ti.effs.reduce(function (a, b) { return a + b; }, 0);
      if (m > bestM) { bestM = m; best = res; }
    });
    return best;
  }
  function autoLineup(mode) {
    const pool = S.cards.slice();
    const res = autoBuild(S.form, pool, mode);
    S.lineup = res.map(function (c) { return c ? c.u : 0; });
    const used = {}; S.lineup.forEach(function (u) { used[u] = 1; });
    const rest = pool.filter(function (c) { return !used[c.u]; }).sort(function (a, b) { return b.o - a.o; });
    const bench = [];
    ['GK', 'D', 'D', 'M', 'M', 'A', 'A'].forEach(function (grp) {
      const i = rest.findIndex(function (c) { return (SG[DB.byId[c.p].pos] || 'M') === grp.replace('D', 'D'); });
      if (i >= 0) bench.push(rest.splice(i, 1)[0].u);
    });
    while (bench.length < 7 && rest.length) bench.push(rest.shift().u);
    while (bench.length < 7) bench.push(0);
    S.bench = bench;
  }
  function changeFormation(nf) {
    const old = slotsOf(S.form);
    const cards = S.lineup.map(function (u) { return u ? cardByU(u) : null; }).filter(Boolean);
    S.form = nf;
    const slots = slotsOf(nf);
    const res = Array(slots.length).fill(null), used = {};
    // zachovaj hráčov na rovnakých pozíciách, ostatných doplň greedy
    slots.forEach(function (s, i) {
      let best = null, bs = -1e9;
      cards.forEach(function (c) { if (used[c.u]) return; const f = fitInfo(s, DB.byId[c.p]); const sc = c.o - f.pen * 1.6; if (sc > bs) { bs = sc; best = c; } });
      if (best) { used[best.u] = 1; res[i] = best; }
    });
    S.lineup = res.map(function (c) { return c ? c.u : 0; });
    fixLineup();
  }

  // ------------------------------------------------------------------
  //  SÚPEROVE TÍMY A ZÁPAS
  // ------------------------------------------------------------------
  function oppTeam(rating, chemPct, r, tier) {
    r = r || Math.random;
    const list = DB.clubNames.filter(function (c) { return (DB.clubs[c.lg][c.club] || []).length >= 11 && (tier ? LGBY[c.lg].t <= tier : true); });
    const cl = list[Math.floor(r() * list.length)];
    const roster = (DB.clubs[cl.lg][cl.club] || []).slice().sort(function (a, b) { return b.ovr - a.ovr; });
    const form = FORM_KEYS[Math.floor(r() * FORM_KEYS.length)];
    const slots = slotsOf(form);
    const used = {};
    const players = slots.map(function (s) {
      let p = null;
      for (let i = 0; i < roster.length; i++) { const q = roster[i]; if (used[q.id]) continue; if (fitInfo(s, q).ok) { p = q; break; } }
      if (!p) for (let i = 0; i < roster.length; i++) { if (!used[roster[i].id]) { p = roster[i]; break; } }
      if (p) used[p.id] = 1;
      return { name: p ? p.name : 'Hráč', pos: s, nat: p ? p.nat : 'ENG', slot: s };
    });
    const noise = players.map(function () { return (r() - 0.5) * 6; });
    const mean = noise.reduce(function (a, b) { return a + b; }, 0) / noise.length;
    const chemAdj = (chemPct / 100 * 3 - 1.5) * 1.2;
    players.forEach(function (p, i) { p.ovr = clamp(Math.round(rating + noise[i] - mean), 40, 99); p.eff = p.ovr + chemAdj; });
    const effs = players.map(function (p) { return p.eff; });
    return { name: cl.club, lg: cl.lg, form: form, rating: rating, chem: chemPct, players: players, slots: slots, lines: lineEffs(effs, slots) };
  }
  function poisson(l, r) { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= r(); } while (p > L && k < 12); return k - 1; }
  const SLOTW = { ST: 5, CF: 5, LW: 3.4, RW: 3.4, CAM: 3, LM: 2.2, RM: 2.2, CM: 1.4, CDM: 0.7, LWB: 0.9, RWB: 0.9, LB: 0.45, RB: 0.45, CB: 0.4, GK: 0.01 };
  function weightedPick(items, wf, r, skip) {
    let tot = 0; const w = items.map(function (it, i) { const x = i === skip ? 0 : Math.max(0.0001, wf(it)); tot += x; return x; });
    let y = r() * tot;
    for (let i = 0; i < items.length; i++) { y -= w[i]; if (y <= 0) return i; }
    return items.length - 1;
  }
  function minuteLabel(m) { return m > 90 ? '90+' + (m - 90) : String(m); }

  // team: {name, lines, scorers:[{name,pos,w,aw}]} ; mode ko => penalty shootout on draw
  function simulate(A, B, o) {
    o = o || {};
    const r = o.r || Math.random;
    const AT = function (t) { return 0.6 * t.lines.A + 0.4 * t.lines.M; };
    const DF = function (t) { return 0.6 * (0.7 * t.lines.D + 0.3 * t.lines.G) + 0.4 * t.lines.M; };
    const la = clamp(1.3 * Math.exp(0.07 * (AT(A) - DF(B))), 0.15, 4.6);
    const lb = clamp(1.3 * Math.exp(0.07 * (AT(B) - DF(A))), 0.15, 4.6);
    const ga = poisson(la, r), gb = poisson(lb, r);
    const ev = [];
    function goals(side, n, T) {
      for (let i = 0; i < n; i++) {
        const si = weightedPick(T.scorers, function (s) { return s.w; }, r);
        const ai = r() < 0.72 ? weightedPick(T.scorers, function (s) { return s.aw; }, r, si) : -1;
        let m = 1 + Math.floor(r() * 93); if (m > 90) m = 90 + (m - 90);
        ev.push({ m: m, t: 'g', s: side, p: T.scorers[si].name, a: ai >= 0 ? T.scorers[ai].name : '' });
      }
    }
    goals('a', ga, A); goals('b', gb, B);
    const ycs = Math.floor(r() * 4);
    for (let i = 0; i < ycs; i++) {
      const side = r() < 0.5 ? 'a' : 'b', T = side === 'a' ? A : B;
      const it = T.scorers[Math.floor(r() * T.scorers.length)];
      ev.push({ m: 5 + Math.floor(r() * 85), t: 'y', s: side, p: it.name, a: '' });
    }
    if (r() < 0.05) { const side = r() < 0.5 ? 'a' : 'b', T = side === 'a' ? A : B; ev.push({ m: 30 + Math.floor(r() * 60), t: 'r', s: side, p: T.scorers[1 + Math.floor(r() * (T.scorers.length - 1))].name, a: '' }); }
    ev.sort(function (x, y) { return x.m - y.m; });
    const poss = clamp(Math.round(50 + (A.lines.M - B.lines.M) * 1.6 + (r() - 0.5) * 6), 30, 70);
    const shA = Math.max(ga + 1, Math.round(la * 4.2 + r() * 5)), shB = Math.max(gb + 1, Math.round(lb * 4.2 + r() * 5));
    const res = {
      a: A.name, b: B.name, ga: ga, gb: gb, ev: ev,
      st: { poss: [poss, 100 - poss], sh: [shA, shB], sot: [Math.min(shA, ga + Math.round(shA * 0.25) + Math.floor(r() * 2)), Math.min(shB, gb + Math.round(shB * 0.25) + Math.floor(r() * 2))], cor: [Math.round(2 + r() * 6 + la), Math.round(2 + r() * 6 + lb)], fou: [Math.round(6 + r() * 8), Math.round(6 + r() * 8)] },
      pen: null, win: ga > gb ? 'a' : gb > ga ? 'b' : null
    };
    res.st.sot[0] = Math.max(res.st.sot[0], ga); res.st.sot[1] = Math.max(res.st.sot[1], gb);
    if (!res.win && o.ko) {
      const pa = clamp(0.74 + (A.lines.A - B.lines.G) * 0.003, 0.6, 0.88), pb = clamp(0.74 + (B.lines.A - A.lines.G) * 0.003, 0.6, 0.88);
      let xa = 0, xb = 0;
      for (let i = 0; i < 5; i++) { if (r() < pa) xa++; if (r() < pb) xb++; }
      let guard = 0;
      while (xa === xb && guard++ < 20) { if (r() < pa) xa++; if (r() < pb) xb++; }
      if (xa === xb) xa++;
      res.pen = [xa, xb]; res.win = xa > xb ? 'a' : 'b';
    }
    return res;
  }
  function scorersFromCards(ti) {
    return ti.cards.map(function (c, i) {
      const p = c ? DB.byId[c.p] : null;
      const st = c ? cardStats(c) : [50, 50, 50, 50, 50, 50];
      const sw = SLOTW[ti.slots[i]] || 1;
      const k = c ? Math.pow(c.o / 70, 3) : 1;
      return { name: p ? p.name : 'Hráč', pos: ti.slots[i], w: sw * k * (p && p.pos === 'GK' ? 0.01 : 1) * (0.8 + st[1] / 250), aw: ((SG[ti.slots[i]] === 'M' ? 3 : SG[ti.slots[i]] === 'A' ? 2.4 : 0.8)) * k * (0.8 + st[2] / 250) };
    });
  }
  function scorersFromOpp(ot) {
    return ot.players.map(function (p) { const sw = SLOTW[p.slot] || 1; return { name: p.name, pos: p.slot, w: sw * Math.pow(p.ovr / 70, 3), aw: (SG[p.slot] === 'M' ? 3 : SG[p.slot] === 'A' ? 2.4 : 0.8) * Math.pow(p.ovr / 70, 3) }; });
  }
  function playMatch(opp, o) {
    const mine = myTeamInfo();
    const A = { name: S.club.name, lines: mine.lines, scorers: scorersFromCards(mine) };
    const B = { name: opp.name, lines: opp.lines, scorers: scorersFromOpp(opp) };
    const res = simulate(A, B, o);
    res.mine = { rating: mine.rating, chem: mine.ch.pct }; res.opp = { rating: opp.rating, chem: opp.chem, form: opp.form, lg: opp.lg };
    return res;
  }
  function momOf(res) {
    const c = {};
    res.ev.forEach(function (e) { if (e.t === 'g') c[e.p] = (c[e.p] || 0) + 1; });
    let best = null, n = 0;
    Object.keys(c).forEach(function (k) { if (c[k] > n) { n = c[k]; best = k; } });
    return best;
  }

  // ------------------------------------------------------------------
  //  ÚLOHY (OBJECTIVES)
  // ------------------------------------------------------------------
  const OBJ = [
    { id: 'd_win', sc: 'd', t: 'win', n: 3, x: 'Vyhraj 3 zápasy', rw: { coins: 1500 } },
    { id: 'd_goal', sc: 'd', t: 'goal', n: 8, x: 'Streľ 8 gólov', rw: { coins: 1000, packs: ['bronze'] } },
    { id: 'd_open', sc: 'd', t: 'open', n: 2, x: 'Otvor 2 balíčky', rw: { coins: 800 } },
    { id: 'd_play', sc: 'd', t: 'play', n: 5, x: 'Zahraj 5 zápasov', rw: { packs: ['silver'] } },
    { id: 'm_w10', sc: 'm', t: 'win', n: 10, x: 'Vyhraj 10 zápasov', rw: { coins: 5000, pts: 20 } },
    { id: 'm_w50', sc: 'm', t: 'win', n: 50, x: 'Vyhraj 50 zápasov', rw: { packs: ['goldJP'], pts: 50 } },
    { id: 'm_w150', sc: 'm', t: 'win', n: 150, x: 'Vyhraj 150 zápasov', rw: { packs: ['pick85'], pts: 100 } },
    { id: 'm_g100', sc: 'm', t: 'goal', n: 100, x: 'Streľ 100 gólov', rw: { packs: ['goldR'] } },
    { id: 'm_prom', sc: 'm', t: 'promo', n: 1, x: 'Postúp do vyššej divízie', rw: { packs: ['goldR'], pts: 30 } },
    { id: 'm_prom5', sc: 'm', t: 'promo', n: 5, x: 'Postúp 5-krát', rw: { packs: ['pick86'], pts: 80 } },
    { id: 'm_sbc', sc: 'm', t: 'sbc', n: 5, x: 'Splň 5 SBC', rw: { packs: ['goldP'] } },
    { id: 'm_sbc25', sc: 'm', t: 'sbc', n: 25, x: 'Splň 25 SBC', rw: { packs: ['pick87'] } },
    { id: 'm_open', sc: 'm', t: 'open', n: 25, x: 'Otvor 25 balíčkov', rw: { coins: 10000 } },
    { id: 'm_sell', sc: 'm', t: 'sell', n: 30, x: 'Predaj 30 kariet', rw: { coins: 5000 } },
    { id: 'm_dwin', sc: 'm', t: 'dwin', n: 10, x: 'Vyhraj 10 zápasov v drafte', rw: { packs: ['pick85'] } },
    { id: 'm_c85', sc: 'm', t: 'c85', n: 1, x: 'Získaj kartu 85+', rw: { packs: ['gu84_1'], coins: 3000 } },
    { id: 'm_c90', sc: 'm', t: 'c90', n: 1, x: 'Získaj kartu 90+', rw: { packs: ['pick88'], pts: 50 } }
  ];
  function objAdd(t, n) {
    if (!S) return;
    const dk = dayKey();
    if (S.obj.dk !== dk) { S.obj.dk = dk; S.obj.d = {}; Object.keys(S.obj.cl).forEach(function (k) { if (k.indexOf('d_') === 0) delete S.obj.cl[k]; }); }
    S.obj.d = S.obj.d || {};
    S.obj.p[t] = (S.obj.p[t] || 0) + n;
    S.obj.d[t] = (S.obj.d[t] || 0) + n;
  }
  function objProg(o) {
    const dk = dayKey();
    if (S.obj.dk !== dk) { S.obj.dk = dk; S.obj.d = {}; Object.keys(S.obj.cl).forEach(function (k) { if (k.indexOf('d_') === 0) delete S.obj.cl[k]; }); }
    return Math.min(o.n, o.sc === 'd' ? (S.obj.d || {})[o.t] || 0 : S.obj.p[o.t] || 0);
  }
  function giveReward(rw) {
    const out = [];
    if (rw.coins) { addCoins(rw.coins); out.push(fc(rw.coins) + ' coinov'); }
    if (rw.pts) { S.pts += rw.pts; out.push(rw.pts + ' bodov'); }
    (rw.packs || []).forEach(function (id) { grantPack(id); out.push((PACKBY[id] || { n: id }).n); });
    return out.join(', ');
  }
  function claimObj(id) {
    const o = OBJ.filter(function (x) { return x.id === id; })[0];
    if (!o || S.obj.cl[id] || objProg(o) < o.n) return '';
    S.obj.cl[id] = 1;
    return giveReward(o.rw);
  }
  function noteCard(c) { if (c.o >= 85) S.obj.p.c85 = 1; if (c.o >= 90) S.obj.p.c90 = 1; }

  // ------------------------------------------------------------------
  //  DIVÍZIE
  // ------------------------------------------------------------------
  function divInfo(l) {
    const gm = l === 1 ? 20 : 15 + Math.floor((10 - l) / 2);
    return { g: gm, w: Math.ceil(gm * 0.66), base: 52 + (10 - l) * 4, win: 500 + (10 - l) * 130 };
  }
  const DIVPACK = { 10: 'silver', 9: 'goldP', 8: 'goldR', 7: 'goldJP', 6: 'pick83', 5: 'pick84', 4: 'pick85', 3: 'pick86', 2: 'pick87', 1: 'pick88' };
  function divOpp() {
    const d = S.div, i = divInfo(d.lvl);
    const prog = d.g / i.g;
    const rating = Math.round(i.base + prog * 1.5 + (Math.random() - 0.5) * 5);
    return oppTeam(clamp(rating, 45, 94), ri(45, 96), Math.random, 0);
  }
  function applyDivResult(res) {
    const d = S.div, i = divInfo(d.lvl);
    const my = res.ga, op = res.gb;
    d.g++; d.gf += my; d.ga += op;
    let coins = 0;
    if (my > op) { d.w++; coins = i.win; }
    else if (my === op) { d.d++; coins = Math.round(i.win / 3); }
    else { d.l++; coins = Math.round(i.win / 6); }
    coins += my * 20;
    addCoins(coins);
    recordStats(res);
    const remaining = i.g - d.g;
    let end = null;
    if (d.w >= i.w) end = 'up';
    else if (d.g >= i.g || d.w + remaining < i.w) end = d.w >= i.w - 3 ? 'stay' : 'down';
    let info = null;
    if (end) {
      const L = d.lvl;
      info = { lvl: L, w: d.w, d: d.d, l: d.l, g: d.g, out: end, rw: '' };
      d.hist.unshift({ lvl: L, w: d.w, d: d.d, l: d.l, g: d.g, out: end, t: Date.now() });
      d.hist = d.hist.slice(0, 30);
      d.seasons++;
      if (end === 'up') {
        const rw = { coins: 2000 + (10 - L) * 1500, pts: 10 + (10 - L) * 10, packs: [DIVPACK[L] || 'silver'] };
        info.rw = giveReward(rw);
        if (L > 1) { d.lvl = L - 1; objAdd('promo', 1); } else info.champ = true;
        d.best = Math.min(d.best, L === 1 ? 1 : d.lvl);
      } else if (end === 'stay') {
        info.rw = giveReward({ coins: 1200 + (10 - L) * 600, packs: [L >= 6 ? 'mixedP' : 'goldP'] });
      } else {
        info.rw = giveReward({ coins: 600 });
        if (L < 10) d.lvl = L + 1;
      }
      d.g = 0; d.w = 0; d.d = 0; d.l = 0; d.gf = 0; d.ga = 0;
    }
    return { coins: coins, end: info };
  }
  function recordStats(res, kind) {
    const my = res.ga, op = res.gb;
    S.st.played++; S.st.gf += my; S.st.ga += op;
    const won = res.win === 'a';
    if (my > op || (my === op && res.win === 'a')) { S.st.w++; objAdd('win', 1); }
    else if (my === op) S.st.d++; else S.st.l++;
    objAdd('play', 1); objAdd('goal', my);
    marketDrift();
    return won;
  }

  // ------------------------------------------------------------------
  //  PRIATEĽSKÝ ZÁPAS
  // ------------------------------------------------------------------
  const FRIEND = [{ k: 'easy', n: 'Ľahký', add: -8, rw: 250 }, { k: 'norm', n: 'Vyrovnaný', add: 0, rw: 450 }, { k: 'hard', n: 'Ťažký', add: 6, rw: 800 }, { k: 'elite', n: 'Elitný', add: 12, rw: 1400 }];
  function friendOpp(k) {
    const f = FRIEND.filter(function (x) { return x.k === k; })[0] || FRIEND[1];
    const mine = myTeamInfo();
    return { opp: oppTeam(clamp(Math.round((mine.rating || 60) + f.add + (Math.random() - 0.5) * 4), 45, 95), ri(50, 95), Math.random, 0), f: f };
  }

  // ------------------------------------------------------------------
  //  DRAFT
  // ------------------------------------------------------------------
  const DRAFT_COST = 10000, DRAFT_PTS = 120;
  const DRAFT_RW = [
    { packs: ['bronze'], coins: 0 }, { packs: ['silver'], coins: 500 }, { packs: ['silverJ'], coins: 1000 }, { packs: ['gold'], coins: 1500 },
    { packs: ['goldP'], coins: 2500 }, { packs: ['goldR'], coins: 3500 }, { packs: ['goldJP'], coins: 5000 }, { packs: ['pick83'], coins: 7000 },
    { packs: ['pick85'], coins: 10000 }, { packs: ['pick87'], coins: 15000, pts: 30 }, { packs: ['pick89'], coins: 40000, pts: 150 }
  ];
  function draftStart(withPts) {
    if (S.draft) return 'Draft už prebieha.';
    if (withPts) { if (S.pts < DRAFT_PTS) return 'Nemáš dosť bodov.'; S.pts -= DRAFT_PTS; }
    else if (!spendCoins(DRAFT_COST)) return 'Nemáš dosť coinov.';
    const forms = []; const ks = FORM_KEYS.slice();
    while (forms.length < 4) forms.push(ks.splice(Math.floor(Math.random() * ks.length), 1)[0]);
    S.draft = { stage: 'form', forms: forms, form: '', picks: [], round: 0, cands: [], wins: 0, opp: null, log: [], last: null };
    S.st.drafts++;
    return '';
  }
  function draftChoose(form) {
    const d = S.draft; if (!d || d.stage !== 'form') return;
    d.form = form; d.picks = Array(11).fill(null); d.round = 0; d.stage = 'pick';
    draftCands();
  }
  function draftCands() {
    const d = S.draft, slots = slotsOf(d.form), slot = slots[d.round];
    const out = [];
    let guard = 0;
    while (out.length < 5 && guard++ < 40) {
      let c;
      if (Math.random() < 0.1) c = drawPromo('any', { f: { pos: slot }, min: 0 }, Math.random);
      else {
        const lo = d.round === 0 ? 74 : 71, p = drawPlayer(lo, 93, 0.09, { pos: slot }, Math.random);
        c = mkBase(p, null, Math.random);
      }
      if (DB.byId[c.p] && fitInfo(slot, DB.byId[c.p]).ok && !out.some(function (x) { return x.p === c.p; }) && !d.picks.some(function (x) { return x && x.p === c.p; })) out.push(c);
    }
    while (out.length < 5) { const p = drawPlayer(70, 88, 0.1, { pos: slot }, Math.random); out.push(mkBase(p, null, Math.random)); }
    d.cands = out;
  }
  function draftPick(i) {
    const d = S.draft; if (!d || d.stage !== 'pick') return;
    d.picks[d.round] = d.cands[i];
    d.round++;
    if (d.round >= 11) { d.stage = 'play'; d.cands = []; d.opp = draftOppFor(0); }
    else draftCands();
  }
  function draftTeamInfo() { return teamInfo(S.draft.picks.slice(), slotsOf(S.draft.form)); }
  function draftOppFor(i) { return oppTeam(Math.round(72 + i * 1.7 + (Math.random() - 0.5) * 2), ri(60, 100), Math.random, 0); }
  function draftPlay(opp) {
    const d = S.draft;
    const ti = draftTeamInfo();
    const A = { name: S.club.name, lines: ti.lines, scorers: scorersFromCards(ti) };
    const B = { name: opp.name, lines: opp.lines, scorers: scorersFromOpp(opp) };
    const res = simulate(A, B, { ko: true });
    res.mine = { rating: ti.rating, chem: ti.ch.pct }; res.opp = { rating: opp.rating, chem: opp.chem, form: opp.form };
    return res;
  }
  function draftApply(res) {
    const d = S.draft;
    recordStats(res);
    const won = res.win === 'a';
    d.log.push({ n: d.opp.name, ga: res.ga, gb: res.gb, pen: res.pen, w: won });
    if (won) { d.wins++; objAdd('dwin', 1); S.st.dbest = Math.max(S.st.dbest, d.wins); }
    if (!won || d.wins >= 10) { d.stage = 'over'; d.opp = null; }
    else d.opp = draftOppFor(d.wins);
    addCoins(won ? 200 : 100);
    return won;
  }
  function draftClaim() {
    const d = S.draft; if (!d || d.stage !== 'over') return '';
    const txt = giveReward(DRAFT_RW[Math.min(10, d.wins)]);
    const w = d.wins;
    S.draft = null;
    return w + ' výhier: ' + txt;
  }

  // ------------------------------------------------------------------
  //  SBC
  // ------------------------------------------------------------------
  function mkSbc(id, name, cat, n, req, rw, rep, desc) { return { id: id, n: name, cat: cat, k: n, req: req, rw: rw, rep: rep || 'o', desc: desc || '' }; }
  const SBCS = [];
  SBCS.push(mkSbc('st1', 'Prvé kroky', 'Štart', 11, [['rating', 52]], { coins: 1500, packs: ['silver'] }, 'o', 'Odovzdaj 11 hráčov – ľubovoľných.'));
  SBCS.push(mkSbc('st2', 'Základná zostava', 'Štart', 11, [['rating', 56], ['chem', 20]], { packs: ['silverP'], coins: 1000 }, 'o'));
  SBCS.push(mkSbc('st3', 'Dobrý začiatok', 'Štart', 11, [['rating', 60], ['chem', 30], ['gold', 1]], { packs: ['gold'] }, 'o'));
  SBCS.push(mkSbc('dd', 'Denná odmena', 'Denné', 5, [['rating', 52]], { coins: 800, packs: ['bronzeP'] }, 'd', 'Raz denne.'));
  SBCS.push(mkSbc('dd2', 'Denná výzva: chémia', 'Denné', 7, [['rating', 58], ['chem', 40]], { packs: ['silver'], coins: 500 }, 'd'));
  SBCS.push(mkSbc('ww', 'Týždenný výber', 'Týždenné', 11, [['rating', 70], ['chem', 50]], { packs: ['goldP'], pts: 10 }, 'w', 'Raz týždenne.'));
  SBCS.push(mkSbc('ub', 'Bronzový upgrade', 'Upgrady', 11, [['rating', 58], ['maxovr', 64]], { packs: ['silver'] }, 'u'));
  SBCS.push(mkSbc('us', 'Strieborný upgrade', 'Upgrady', 11, [['rating', 68], ['maxovr', 74]], { packs: ['gold'] }, 'u'));
  SBCS.push(mkSbc('ug', 'Zlatý upgrade', 'Upgrady', 11, [['rating', 76], ['gold', 3]], { packs: ['goldP'] }, 'u'));
  SBCS.push(mkSbc('ur', 'Rare upgrade', 'Upgrady', 11, [['rating', 78], ['rare', 4]], { packs: ['goldR'] }, 'u'));
  SBCS.push(mkSbc('u82', '82+ upgrade', 'Upgrady', 11, [['rating', 80], ['chem', 40]], { packs: ['gu82_1'] }, 'u'));
  SBCS.push(mkSbc('u83', '83+ upgrade', 'Upgrady', 11, [['rating', 82], ['chem', 40]], { packs: ['pick83'] }, 'u'));
  SBCS.push(mkSbc('u84', '84+ upgrade', 'Upgrady', 11, [['rating', 83], ['chem', 40]], { packs: ['pick84'] }, 'u'));
  SBCS.push(mkSbc('u85', '85+ upgrade', 'Upgrady', 11, [['rating', 84], ['chem', 40]], { packs: ['pick85'] }, 'u'));
  SBCS.push(mkSbc('u87', '87+ upgrade', 'Upgrady', 11, [['rating', 86], ['chem', 40]], { packs: ['pick87'] }, 'u'));
  LGDEF.filter(function (l) { return l.t === 1; }).forEach(function (l, i) {
    SBCS.push(mkSbc('lg' + l.k, l.n + ' – výzva', 'Ligy', 11, [['rating', 70 + (i % 5) * 2], ['lg', 7], ['chem', 40]], { packs: ['goldR'], coins: 3000 }, 'o', 'Aspoň 7 hráčov z ligy.'));
  });
  ['ENG', 'ESP', 'FRA', 'GER', 'ITA', 'POR', 'BRA', 'ARG'].forEach(function (nt, i) {
    SBCS.push(mkSbc('nt' + nt, NATN[nt] + ' – výzva', 'Národnosti', 11, [['rating', 74 + (i % 4)], ['nat', 6], ['chem', 40]], { packs: ['pickG' + 'A'], coins: 2500 }, 'o', 'Aspoň 6 hráčov z jednej krajiny.'));
  });
  SBCS.push(mkSbc('mq1', 'Marquee: Špeciálny výber', 'Marquee', 11, [['rating', 84], ['chem', 70], ['special', 1]], { packs: ['pickPtotw'], pts: 20 }, 'o'));
  SBCS.push(mkSbc('mq2', 'Marquee: Hrdina', 'Marquee', 11, [['rating', 86], ['chem', 75], ['club', 3]], { packs: ['pickPhero'], pts: 30 }, 'o'));
  SBCS.push(mkSbc('mq3', 'Marquee: Ikona', 'Marquee', 11, [['rating', 88], ['chem', 80], ['lg', 4]], { packs: ['pickPicon'], pts: 60 }, 'o'));
  SBCS.push(mkSbc('mq4', 'Marquee: 90+ hráč', 'Marquee', 11, [['rating', 89], ['chem', 80]], { packs: ['gu90_1', 'pick88'], pts: 40 }, 'o'));

  function sbcReqText(r) {
    switch (r[0]) {
      case 'rating': return 'Rating tímu: min. ' + r[1];
      case 'chem': return 'Chémia tímu: min. ' + r[1] + ' %';
      case 'club': return 'Hráči z rovnakého klubu: min. ' + r[1];
      case 'lg': return 'Hráči z rovnakej ligy: min. ' + r[1];
      case 'nat': return 'Hráči z rovnakej krajiny: min. ' + r[1];
      case 'rare': return 'Rare karty: min. ' + r[1];
      case 'gold': return 'Zlaté karty (75+): min. ' + r[1];
      case 'special': return 'Špeciálne karty: min. ' + r[1];
      case 'maxovr': return 'Všetci hráči s ratingom max. ' + r[1];
      case 'minovr': return 'Hráči s ratingom ' + r[1] + '+: min. ' + r[2];
    }
    return '';
  }
  function maxGroup(cards, key) {
    const m = {}; let b = 0;
    cards.forEach(function (c) { const k = DB.byId[c.p][key]; m[k] = (m[k] || 0) + 1; if (m[k] > b) b = m[k]; });
    return b;
  }
  function sbcEval(def, cards) {
    const out = [];
    const full = cards.length === def.k;
    out.push({ t: 'Počet hráčov: ' + cards.length + ' / ' + def.k, ok: full, raw: full });
    const rating = teamRating(cards);
    const chem = chemCalc(cards, [], true).pct;
    def.req.forEach(function (r) {
      let ok = false, cur = '';
      switch (r[0]) {
        case 'rating': ok = rating >= r[1]; cur = String(rating); break;
        case 'chem': ok = chem >= r[1]; cur = chem + ' %'; break;
        case 'club': { const v = maxGroup(cards, 'club'); ok = v >= r[1]; cur = String(v); break; }
        case 'lg': { const v = maxGroup(cards, 'lg'); ok = v >= r[1]; cur = String(v); break; }
        case 'nat': { const v = maxGroup(cards, 'nat'); ok = v >= r[1]; cur = String(v); break; }
        case 'rare': { const v = cards.filter(function (c) { return c.r.charAt(1) === 'r' || RAR[c.r].sp; }).length; ok = v >= r[1]; cur = String(v); break; }
        case 'gold': { const v = cards.filter(function (c) { return c.o >= 75; }).length; ok = v >= r[1]; cur = String(v); break; }
        case 'special': { const v = cards.filter(function (c) { return RAR[c.r].sp; }).length; ok = v >= r[1]; cur = String(v); break; }
        case 'maxovr': { const v = cards.length ? Math.max.apply(null, cards.map(function (c) { return c.o; })) : 0; ok = v <= r[1]; cur = String(v); break; }
        case 'minovr': { const v = cards.filter(function (c) { return c.o >= r[1]; }).length; ok = v >= r[2]; cur = String(v); break; }
      }
      out.push({ t: sbcReqText(r), ok: ok, cur: cur, raw: ok });
    });
    const all = out.every(function (x) { return x.ok; });
    return { items: out, ok: all, rating: rating, chem: chem };
  }
  function sbcAvailable(def) {
    const dk = dayKey(), wk = weekKey();
    const d = S.sbc.done[def.id];
    if (def.rep === 'o') return !d;
    if (def.rep === 'd') return d !== dk;
    if (def.rep === 'w') return d !== wk;
    return true;
  }
  function sbcDone(def) {
    const dk = dayKey(), wk = weekKey();
    if (def.rep === 'o') S.sbc.done[def.id] = 1;
    else if (def.rep === 'd') S.sbc.done[def.id] = dk;
    else if (def.rep === 'w') S.sbc.done[def.id] = wk;
    S.sbc.cnt = S.sbc.cnt || {};
    S.sbc.cnt[def.id] = (S.sbc.cnt[def.id] || 0) + 1;
  }

  function sbcAuto(def, avail) {
    const need = def.k;
    if (avail.length < need) return null;
    const price = {}; avail.forEach(function (c) { price[c.u] = cardPrice(c); });
    const sorted = avail.slice().sort(function (a, b) { return price[a.u] - price[b.u] || a.o - b.o; });
    const reqG = def.req.filter(function (r) { return r[0] === 'club' || r[0] === 'lg' || r[0] === 'nat'; });
    function groupKeys(key, n) {
      const m = {};
      sorted.forEach(function (c) { const k = DB.byId[c.p][key]; (m[k] = m[k] || []).push(c); });
      return Object.keys(m).filter(function (k) { return m[k].length >= n; }).map(function (k) { return { k: k, cost: m[k].slice(0, n).reduce(function (a, c) { return a + price[c.u]; }, 0), cards: m[k] }; }).sort(function (a, b) { return a.cost - b.cost; }).slice(0, 4);
    }
    const options = reqG.map(function (r) { return groupKeys(r[0], r[1]).concat([{ k: null }]); });
    if (reqG.some(function (r, i) { return options[i].length === 1; })) return null;
    function combos(i) {
      if (i >= options.length) return [[]];
      const rest = combos(i + 1), out = [];
      options[i].forEach(function (o) { if (o.k === null) return; rest.forEach(function (r) { out.push([o].concat(r)); }); });
      return out;
    }
    const tries = reqG.length ? combos(0) : [[]];
    let best = null, bestCost = Infinity;
    tries.forEach(function (combo) {
      const sel = [], used = {}, locked = {};
      combo.forEach(function (o, i) {
        let n = reqG[i][1], cnt = 0;
        sel.forEach(function (c) { if (DB.byId[c.p][reqG[i][0]] === o.k) cnt++; });
        o.cards.forEach(function (c) { if (cnt >= n || used[c.u]) return; used[c.u] = 1; sel.push(c); locked[c.u] = 1; cnt++; });
      });
      for (let i = 0; i < sorted.length && sel.length < need; i++) { const c = sorted[i]; if (!used[c.u]) { used[c.u] = 1; sel.push(c); } }
      if (sel.length > need) sel.length = need;
      let guard = 0, ok = false;
      while (guard++ < 500) {
        const ev = sbcEval(def, sel);
        if (ev.ok) { ok = true; break; }
        let fixed = false;
        for (let b = 0; b < def.req.length && !fixed; b++) {
          const r = def.req[b], it = ev.items[b + 1];
          if (it.raw) continue;
          const rate = function (x) { return x.o; };
          const swapOut = function (pred) {
            let idx = -1, lo = 999;
            sel.forEach(function (c, i) { if (locked[c.u]) return; if (pred(c) && c.o < lo) { lo = c.o; idx = i; } });
            return idx;
          };
          const mx = def.req.reduce(function (m, q) { return q[0] === 'maxovr' ? Math.min(m, q[1]) : m; }, 999);
          if (r[0] === 'rating' || r[0] === 'minovr') {
            const idx = swapOut(function (c) { return r[0] === 'minovr' ? c.o < r[1] : true; });
            if (idx < 0) continue;
            const cur = sel[idx];
            let cand = null, cs = Infinity;
            sorted.forEach(function (c) { if (used[c.u]) return; if (c.o <= cur.o) return; if (r[0] === 'minovr' && c.o < r[1]) return; if (mx < 999 && c.o > mx) return; const pr = price[c.u] / Math.max(1, c.o - cur.o); if (pr < cs) { cs = pr; cand = c; } });
            if (cand) { used[cur.u] = 0; used[cand.u] = 1; sel[idx] = cand; fixed = true; }
          } else if (r[0] === 'rare' || r[0] === 'gold' || r[0] === 'special') {
            const q = function (c) { return r[0] === 'rare' ? (c.r.charAt(1) === 'r' || RAR[c.r].sp) : r[0] === 'gold' ? c.o >= 75 : !!RAR[c.r].sp; };
            const idx = swapOut(function (c) { return !q(c); });
            if (idx < 0) continue;
            let cand = null, cs = Infinity;
            sorted.forEach(function (c) { if (used[c.u] || !q(c)) return; if (price[c.u] < cs) { cs = price[c.u]; cand = c; } });
            if (cand) { used[sel[idx].u] = 0; used[cand.u] = 1; sel[idx] = cand; fixed = true; }
          } else if (r[0] === 'chem') {
            const ch = chemCalc(sel, [], true);
            let idx = -1, lo = 9;
            sel.forEach(function (c, i) { if (locked[c.u]) return; if (ch.per[i].chem < lo) { lo = ch.per[i].chem; idx = i; } });
            if (idx < 0) continue;
            const lg = mostCommon(sel, 'lg'), nt = mostCommon(sel, 'nat'), cl = mostCommon(sel, 'club');
            let cand = null, cs = -1e9;
            sorted.forEach(function (c) { if (used[c.u]) return; const p = DB.byId[c.p]; const sc = (p.lg === lg ? 2 : 0) + (p.nat === nt ? 1.5 : 0) + (p.club === cl ? 2 : 0) + c.o * 0.02 - price[c.u] / 8000; if (sc > cs) { cs = sc; cand = c; } });
            if (cand) { used[sel[idx].u] = 0; used[cand.u] = 1; sel[idx] = cand; fixed = true; }
          } else if (r[0] === 'maxovr') {
            let idx = -1, hi = -1;
            sel.forEach(function (c, i) { if (c.o > r[1] && c.o > hi) { hi = c.o; idx = i; } });
            if (idx < 0) continue;
            let cand = null, cs = -1;
            sorted.forEach(function (c) { if (used[c.u] || c.o > r[1]) return; if (c.o > cs) { cs = c.o; cand = c; } });
            if (cand) { used[sel[idx].u] = 0; used[cand.u] = 1; sel[idx] = cand; fixed = true; }
          }
        }
        if (!fixed) break;
      }
      if (ok) {
        const cost = sel.reduce(function (a, c) { return a + price[c.u]; }, 0);
        if (cost < bestCost) { bestCost = cost; best = sel.slice(); }
      }
    });
    return best;
  }
  function mostCommon(cards, key) {
    const m = {}; let b = null, n = 0;
    cards.forEach(function (c) { const k = DB.byId[c.p][key]; m[k] = (m[k] || 0) + 1; if (m[k] > n) { n = m[k]; b = k; } });
    return b;
  }

  // ------------------------------------------------------------------
  //  UI: ZÁKLAD
  // ------------------------------------------------------------------
  const UI = {
    tab: 'team', sub: { team: 'lineup', shop: 'basic', market: '', sbc: 'sbc', play: 'div' },
    coll: { q: '', lg: '', pos: '', nat: '', rar: '', omin: '', omax: '', pmin: '', pmax: '', sort: 'od', sel: {}, mode: false, page: 0 },
    mk: { q: '', lg: '', pos: '', nat: '', rar: '', club: '', omin: '', omax: '', pmin: '', pmax: '', sort: 'pa', page: 0 },
    promoBand: 'all', picker: null, modal: null, po: null, sbc: null, live: null, shopMsg: ''
  };
  const TABS = [['team', '🏠', 'Tím'], ['shop', '📦', 'Obchod'], ['market', '🔍', 'Trh'], ['sbc', '🧩', 'SBC'], ['play', '⚽', 'Hrať']];
  const BADGES = 10;
  function badgeSvg(i, c1, c2, sz) {
    sz = sz || 32;
    const sh = [
      '<path d="M16 2 L29 7 V17 C29 24 22 29 16 31 C10 29 3 24 3 17 V7 Z" fill="C1" stroke="C2" stroke-width="2"/>',
      '<circle cx="16" cy="16" r="13" fill="C1" stroke="C2" stroke-width="2.5"/><circle cx="16" cy="16" r="6" fill="C2"/>',
      '<path d="M16 2 L20 12 L30 12 L22 19 L25 29 L16 23 L7 29 L10 19 L2 12 L12 12 Z" fill="C1" stroke="C2" stroke-width="1.6"/>',
      '<path d="M18 2 L7 18 H14 L12 30 L26 12 H18 Z" fill="C1" stroke="C2" stroke-width="2"/>',
      '<path d="M3 24 L5 9 L11 15 L16 5 L21 15 L27 9 L29 24 Z" fill="C1" stroke="C2" stroke-width="2"/>',
      '<path d="M16 2 L28 9 V23 L16 30 L4 23 V9 Z" fill="C1" stroke="C2" stroke-width="2"/><path d="M16 9 V23 M9 12.5 L23 19.5" stroke="C2" stroke-width="2"/>',
      '<path d="M16 2 L30 16 L16 30 L2 16 Z" fill="C1" stroke="C2" stroke-width="2"/><circle cx="16" cy="16" r="4" fill="C2"/>',
      '<circle cx="16" cy="16" r="13" fill="none" stroke="C1" stroke-width="5"/><circle cx="16" cy="16" r="5" fill="C2"/>',
      '<path d="M16 3 L30 28 H2 Z" fill="C1" stroke="C2" stroke-width="2"/>',
      '<rect x="3" y="3" width="26" height="26" rx="4" fill="C1" stroke="C2" stroke-width="2"/><path d="M12 3 V29 M20 3 V29 M3 12 H29 M3 20 H29" stroke="C2" stroke-width="2.6"/>'
    ][i % BADGES].replace(/"C1"/g, '"' + c1 + '"').replace(/"C2"/g, '"' + c2 + '"');
    return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 32 32">' + sh + '</svg>';
  }
  function kitSvg(c1, c2, pat, sz) {
    sz = sz || 56;
    const body = 'M14 6 L22 3 Q32 10 42 3 L50 6 L58 16 L50 22 L46 18 V54 H18 V18 L14 22 L6 16 Z';
    let fill = '<path d="' + body + '" fill="' + c1 + '"/>';
    let ov = '';
    if (pat === 1) { for (let i = 0; i < 5; i++) ov += '<rect x="' + (18 + i * 6.4) + '" y="2" width="3.2" height="54" fill="' + c2 + '"/>'; }
    else if (pat === 2) ov = '<rect x="18" y="26" width="28" height="8" fill="' + c2 + '"/>';
    else if (pat === 3) ov = '<rect x="32" y="2" width="16" height="54" fill="' + c2 + '"/>';
    return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 64 60"><defs><clipPath id="kc' + pat + 'a"><path d="' + body + '"/></clipPath></defs>' + fill + '<g clip-path="url(#kc' + pat + 'a)">' + ov + '</g><path d="M26 4 Q32 12 38 4" fill="none" stroke="' + c2 + '" stroke-width="2.4"/><path d="' + body + '" fill="none" stroke="#0006" stroke-width="1"/><path d="M6 16 L14 22 M58 16 L50 22" stroke="' + c2 + '" stroke-width="3"/></svg>';
  }

  const CSS = [
    '#u9-root{position:fixed;inset:0;z-index:9000;background:#0b1220;color:#f4f6fb;font-family:Arial,sans-serif;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch}',
    '#u9-root *{box-sizing:border-box}',
    '#u9-root button{width:auto;margin:0;font:inherit;border-radius:9px;padding:9px 12px;border:0;background:#2a3a55;color:#fff;font-weight:700;cursor:pointer}',
    '#u9-root button.pr{background:linear-gradient(#34e08a,#17b866);color:#06281a}',
    '#u9-root button.gd{background:linear-gradient(#ffe27a,#e2a914);color:#2b1f00}',
    '#u9-root button.dg{background:#7a2330;color:#ffe1e5}',
    '#u9-root button:disabled{opacity:.45}',
    '#u9-root input,#u9-root select{width:100%;margin:0;font:inherit;border-radius:8px;padding:9px;border:1px solid #33435e;background:#0f1a2c;color:#fff}',
    '#u9-root .u9-top{position:sticky;top:0;z-index:5;background:#0f1a2c;border-bottom:1px solid #26354d;padding:8px 10px;display:flex;align-items:center;gap:8px}',
    '#u9-root .u9-cur{background:#16233a;border-radius:9px;padding:5px 9px;font-weight:800;font-size:13px;white-space:nowrap}',
    '#u9-root .u9-wrap{max-width:900px;margin:0 auto;padding:10px 10px 90px}',
    '#u9-root .u9-nav{position:fixed;left:0;right:0;bottom:0;z-index:6;background:#0f1a2c;border-top:1px solid #26354d;display:grid;grid-template-columns:repeat(5,1fr)}',
    '#u9-root .u9-nav button{background:none;border-radius:0;font-size:11px;padding:8px 2px;color:#9fb0c9}',
    '#u9-root .u9-nav button.on{color:#34e08a;background:#13233a}',
    '#u9-root .u9-sub{display:flex;gap:6px;overflow-x:auto;margin-bottom:10px;padding-bottom:2px}',
    '#u9-root .u9-sub button{flex:none;background:#16233a;font-size:13px}',
    '#u9-root .u9-sub button.on{background:#34e08a;color:#06281a}',
    '#u9-root .u9-box{background:#14203a;border:1px solid #26354d;border-radius:12px;padding:10px;margin-bottom:10px}',
    '#u9-root h3{margin:4px 0 8px;font-size:15px}',
    '#u9-root h4{margin:12px 0 6px;font-size:13px;color:#9fb0c9}',
    '#u9-root .dim{color:#93a4c0;font-size:12px}',
    '#u9-root .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}',
    '#u9-root .row>*{flex:0 1 auto;min-width:0}#u9-root .row>.grow{flex:1 1 0}',
    '#u9-root .grow{flex:1;min-width:0}',
    '#u9-root .grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '#u9-root .grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}',
    '#u9-root .cards{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-start}',
    '#u9-root .stat{text-align:center;background:#101b30;border-radius:10px;padding:8px 4px}',
    '#u9-root .stat b{display:block;font-size:18px}',
    '#u9-root .pill{display:inline-block;background:#101b30;border-radius:7px;padding:3px 7px;font-size:11px;margin:1px}',
    '#u9-root .pitch{background:linear-gradient(180deg,#1b7d4a,#145f39);border:2px solid #5fc08c;border-radius:12px;padding:8px 2px;margin:8px 0;position:relative}',
    '#u9-root .prow{display:flex;justify-content:space-around;align-items:flex-start;margin:6px 0}',
    '#u9-root .slot{display:flex;flex-direction:column;align-items:center;min-width:0;cursor:pointer}',
    '#u9-root .empty{width:62px;height:88px;font-size:11px;border:2px dashed #ffffff66;border-radius:10px;display:flex;align-items:center;justify-content:center;flex-direction:column;color:#ffffffaa;font-weight:800}',
    '#u9-root .pips{display:flex;gap:2px;margin-top:2px}',
    '#u9-root .pips i{width:7px;height:7px;border-radius:50%;background:#0006;display:block}',
    '#u9-root .pips i.on0{background:#ef4444}#u9-root .pips i.on1{background:#f59e0b}#u9-root .pips i.on2{background:#a3e635}#u9-root .pips i.on3{background:#34e08a}',
    '#u9-root .slabel{font-size:9px;color:#fff;background:#0007;border-radius:4px;padding:0 4px;margin-top:2px}',
    '#u9-root .u9c{--u:11px;position:relative;flex:none;width:calc(var(--u)*7.4);height:calc(var(--u)*10.4);color:var(--tx);background:linear-gradient(150deg,var(--b),var(--a));clip-path:polygon(50% 0,100% 7%,100% 88%,50% 100%,0 88%,0 7%);user-select:none;cursor:pointer;overflow:hidden}',
    '#u9-root .u9c:before{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 30%,#ffffff40 48%,transparent 62%);pointer-events:none}',
    '#u9-root .u9c.sp:before{animation:u9shine 3.2s infinite}',
    '@keyframes u9shine{0%{transform:translateX(-120%)}60%,100%{transform:translateX(120%)}}',
    '#u9-root .u9c>div,#u9-root .u9c>svg{position:absolute}',
    '#u9-root .u9c .o{left:calc(var(--u)*.8);top:calc(var(--u)*.9);font-size:calc(var(--u)*1.9);font-weight:900;line-height:1}',
    '#u9-root .u9c .p{left:calc(var(--u)*.9);top:calc(var(--u)*3.1);font-size:calc(var(--u)*.95);font-weight:800;line-height:1}',
    '#u9-root .u9c .n{left:calc(var(--u)*.9);top:calc(var(--u)*4.3);font-size:calc(var(--u)*.68);font-weight:700;line-height:1}',
    '#u9-root .u9c .l{left:calc(var(--u)*.9);top:calc(var(--u)*5.2);font-size:calc(var(--u)*.68);font-weight:700;opacity:.85;line-height:1}',
    '#u9-root .u9c .im{right:calc(var(--u)*.7);top:calc(var(--u)*.9);width:calc(var(--u)*4.4);height:calc(var(--u)*4.8);opacity:.9}',
    '#u9-root .u9c .nm{left:calc(var(--u)*.2);right:calc(var(--u)*.2);top:calc(var(--u)*6.3);text-align:center;font-size:calc(var(--u)*.86);font-weight:900;text-transform:uppercase;white-space:nowrap;overflow:hidden;line-height:1.1}',
    '#u9-root .u9c .st{left:calc(var(--u)*.9);right:calc(var(--u)*.9);top:calc(var(--u)*7.7);display:grid;grid-template-columns:repeat(6,1fr);font-size:calc(var(--u)*.62);text-align:center;line-height:1.15;font-weight:800}',
    '#u9-root .u9c .st span{display:block;font-weight:600;opacity:.75;font-size:.82em}',
    '#u9-root .u9c .cl{left:calc(var(--u)*.4);right:calc(var(--u)*.4);bottom:calc(var(--u)*.5);text-align:center;font-size:calc(var(--u)*.58);font-weight:700;opacity:.85;white-space:nowrap;overflow:hidden;line-height:1}',
    '#u9-root .u9c.xs{--u:8.6px}#u9-root .u9c.xs .st,#u9-root .u9c.xs .cl,#u9-root .u9c.xs .l{display:none}#u9-root .u9c.xs .nm{top:calc(var(--u)*6.6);font-size:calc(var(--u)*1)}',
    '#u9-root .u9c.lg{--u:20px}#u9-root .u9c.xl{--u:26px}',
    '#u9-root .u9c.sel{filter:brightness(1.2) saturate(1.3)}#u9-root .u9c.sel:after{content:"✔";position:absolute;right:calc(var(--u)*.8);bottom:calc(var(--u)*1.4);font-size:calc(var(--u)*1.3);color:#fff;background:#12a95b;border-radius:50%;width:calc(var(--u)*2);height:calc(var(--u)*2);display:flex;align-items:center;justify-content:center}',
    '#u9-root .cwrap{display:flex;flex-direction:column;align-items:center;gap:3px}',
    '#u9-root .cwrap small{font-size:10px;color:#cfd9ea;max-width:8em;text-align:center}',
    '#u9-root .price{font-size:11px;font-weight:800;color:#ffd76a}',
    '#u9-root .mdl{position:fixed;inset:0;z-index:9100;background:#000b;display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:10px}',
    '#u9-root .mbox{background:#101b30;border:1px solid #2c3d59;border-radius:14px;width:100%;max-width:520px;padding:12px;margin:auto}',
    '#u9-root .list{display:flex;flex-direction:column;gap:6px}',
    '#u9-root .li{display:flex;align-items:center;gap:8px;background:#101b30;border-radius:10px;padding:6px;cursor:pointer}',
    '#u9-root .ok{color:#34e08a}#u9-root .bad{color:#ff6b7a}',
    '#u9-root .packt{background:linear-gradient(160deg,#1c2b49,#101b30);border:1px solid #2c3d59;border-radius:12px;padding:10px;display:flex;gap:10px;align-items:center}',
    '#u9-root .pack{width:46px;height:62px;border-radius:7px;flex:none;position:relative;background:linear-gradient(145deg,var(--pa),var(--pb));border:2px solid #fff6;box-shadow:0 2px 8px #0008;display:flex;align-items:center;justify-content:center;font-size:20px}',
    '#u9-root .pack.big{width:150px;height:200px;font-size:60px;border-radius:14px}',
    '#u9-root .shake{animation:u9shk .12s infinite}',
    '@keyframes u9shk{0%{transform:rotate(-4deg) scale(1.03)}50%{transform:rotate(4deg) scale(1.06)}100%{transform:rotate(-4deg) scale(1.03)}}',
    '#u9-root .flash{animation:u9fl 1.1s ease-out forwards}',
    '@keyframes u9fl{0%{box-shadow:0 0 0 0 var(--g);opacity:1}100%{box-shadow:0 0 0 160vmax var(--g);opacity:1}}',
    '#u9-root .flip{animation:u9flip .55s ease-out}',
    '@keyframes u9flip{0%{transform:rotateY(90deg) scale(.7);opacity:0}100%{transform:rotateY(0) scale(1);opacity:1}}',
    '#u9-root .bar{height:8px;border-radius:4px;background:#0f1a2c;overflow:hidden;display:flex}',
    '#u9-root .bar i{display:block;height:100%}',
    '#u9-root .score{font-size:34px;font-weight:900;text-align:center;letter-spacing:2px}',
    '#u9-root .feed{max-height:200px;overflow-y:auto;font-size:13px;display:flex;flex-direction:column;gap:4px}',
    '#u9-root .toast{position:fixed;left:50%;bottom:76px;transform:translateX(-50%);background:#34e08a;color:#06281a;font-weight:800;padding:9px 14px;border-radius:10px;z-index:9300;max-width:90%;text-align:center;font-size:13px}',
    '#u9-root .toast.err{background:#ff6b7a;color:#2b0509}',
    '#u9-mode{margin-bottom:12px}',
    '#u9-mode button{width:100%;margin:5px 0;font-size:16px;padding:16px;border:0;border-radius:12px;font-weight:800;cursor:pointer}'
  ].join('\n');

  function injectStyle() {
    if (g('u9-style')) return;
    const st = document.createElement('style'); st.id = 'u9-style'; st.textContent = CSS; document.head.appendChild(st);
  }

  function initials(n) { const a = String(n).split(' '); return (a[0] ? a[0][0] : '') + (a.length > 1 ? a[a.length - 1][0] : ''); }
  function shortName(n) { const a = String(n).trim().split(/\s+/); return a.length > 1 ? a[a.length - 1] : a[0]; }
  function cardHtml(c, o) {
    o = o || {};
    const p = DB.byId[c.p];
    if (!p) return '';
    const R = RAR[c.r] || RAR.gc;
    const st = cardStats(c);
    const gk = p.pos === 'GK';
    const L = LGBY[p.lg] || { s: '' };
    const labels = gk ? STG : STN;
    const stH = st.map(function (v, i) { return '<div>' + v + '<span>' + labels[i] + '</span></div>'; }).join('');
    return '<div class="u9c ' + (o.sz || 'sm') + (R.sp ? ' sp' : '') + (o.sel ? ' sel' : '') + '" style="--a:' + R.a + ';--b:' + R.b + ';--tx:' + R.tx + ';--ac:' + R.ac + '"' + (o.click ? ' onclick="' + o.click + '"' : '') + '>' +
      '<div class="o">' + c.o + '</div><div class="p">' + (o.pos || p.pos) + '</div><div class="n">' + esc(p.nat) + '</div><div class="l">' + esc(L.s) + '</div>' +
      '<svg class="im" viewBox="0 0 40 44"><circle cx="20" cy="14" r="9" fill="' + R.ac + '" opacity=".55"/><path d="M3 44 C3 28 11 24 20 24 C29 24 37 28 37 44 Z" fill="' + R.ac + '" opacity=".55"/></svg>' +
      '<div class="nm">' + esc(shortName(p.name)) + '</div><div class="st">' + stH + '</div><div class="cl">' + esc(p.club) + '</div></div>';
  }
  function pips(n) { let h = ''; for (let i = 0; i < 3; i++) h += '<i class="' + (i < n ? 'on' + n : '') + '"></i>'; return '<div class="pips">' + h + '</div>'; }
  function cardBox(c, o) {
    o = o || {};
    return '<div class="cwrap">' + cardHtml(c, o) + (o.price ? '<div class="price">' + fc(o.price) + '</div>' : '') + (o.sub ? '<small>' + o.sub + '</small>' : '') + '</div>';
  }

  function toast(msg, err) {
    const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg;
    const root = g('u9-root'); if (!root) return;
    root.appendChild(t); setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 2600);
  }

  // ------------------------------------------------------------------
  //  KOSTRA
  // ------------------------------------------------------------------
  function ensureRoot() {
    injectStyle();
    let r = g('u9-root');
    if (!r) {
      r = document.createElement('div'); r.id = 'u9-root'; r.style.display = 'none';
      r.innerHTML = '<div class="u9-top" id="u9-top"></div><div class="u9-wrap" id="u9-main"></div><div class="u9-nav" id="u9-nav"></div><div id="u9-modal"></div>';
      document.body.appendChild(r);
    }
    return r;
  }
  function renderTop() {
    g('u9-top').innerHTML = '<button onclick="FM9a(\'menu\')" style="padding:7px 9px">☰</button>' + badgeSvg(S.club.badge, S.club.c1, S.club.c2, 26) + '<div class="grow" style="font-weight:800;font-size:13px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">' + esc(S.club.name) + '</div><div class="u9-cur">🪙 ' + fc(S.coins) + '</div><div class="u9-cur">💎 ' + fc(S.pts) + '</div>';
    g('u9-nav').innerHTML = TABS.map(function (t) {
      const badge = t[0] === 'shop' && S.inbox.length ? ' (' + S.inbox.length + ')' : '';
      return '<button class="' + (UI.tab === t[0] ? 'on' : '') + '" onclick="FM9a(\'tab\',\'' + t[0] + '\')">' + t[1] + '<br>' + t[2] + badge + '</button>';
    }).join('');
  }
  function subBar(tab, items) {
    return '<div class="u9-sub">' + items.map(function (x) { return '<button class="' + (UI.sub[tab] === x[0] ? 'on' : '') + '" onclick="FM9a(\'sub\',\'' + tab + '\',\'' + x[0] + '\')">' + x[1] + '</button>'; }).join('') + '</div>';
  }
  function render() {
    if (!S || !DB.ready) return;
    renderTop();
    const m = g('u9-main');
    const keepY = g('u9-root').scrollTop;
    let h = '';
    try {
      if (UI.tab === 'team') h = viewTeam();
      else if (UI.tab === 'shop') h = viewShop();
      else if (UI.tab === 'market') h = viewMarket();
      else if (UI.tab === 'sbc') h = viewSbc();
      else h = viewPlay();
    } catch (e) { console.error(e); h = '<div class="u9-box bad">Chyba zobrazenia: ' + esc(e.message) + '</div>'; }
    m.innerHTML = h;
    renderModal();
    g('u9-root').scrollTop = keepY;
  }
  function setModal(html) { UI.modal = html; renderModal(); }
  function renderModal() {
    const el = g('u9-modal'); if (!el) return;
    el.innerHTML = UI.modal ? '<div class="mdl" onclick="if(event.target===this)FM9a(\'closeModal\')"><div class="mbox">' + UI.modal + '</div></div>' : '';
  }

  // ------------------------------------------------------------------
  //  TÍM
  // ------------------------------------------------------------------
  function slotCardHtml(i, ti) {
    const slot = ti.slots[i], c = ti.cards[i];
    if (!c) return '<div class="slot" onclick="FM9a(\'slot\',' + i + ')"><div class="empty">+<small style="font-size:9px">' + slot + '</small></div></div>';
    const per = ti.ch.per[i];
    const p = DB.byId[c.p];
    return '<div class="slot" onclick="FM9a(\'slot\',' + i + ')">' + cardHtml(c, { sz: 'xs', pos: slot }) + pips(per.chem) + (!per.ok ? '<div class="slabel" style="background:#b4232f">' + p.pos + '→' + slot + '</div>' : '') + '</div>';
  }
  function viewTeam() {
    const sub = UI.sub.team;
    let h = subBar('team', [['lineup', 'Zostava'], ['coll', 'Zbierka (' + S.cards.length + ')'], ['custom', 'Prispôsobiť']]);
    if (sub === 'lineup') h += viewLineup();
    else if (sub === 'coll') h += viewColl();
    else h += viewCustom();
    return h;
  }
  function viewLineup() {
    fixLineup();
    const ti = myTeamInfo();
    const rows = FORMS[S.form];
    let idx = 0, pitch = '';
    const rowsHtml = rows.map(function (r) {
      const items = r.map(function () { const h = slotCardHtml(idx, ti); idx++; return h; });
      return '<div class="prow">' + items.join('') + '</div>';
    });
    pitch = '<div class="pitch">' + rowsHtml.reverse().join('') + '</div>';
    const filled = ti.cards.filter(Boolean).length;
    let h = '<div class="u9-box"><div class="grid3"><div class="stat"><b>' + (filled ? ti.rating : '—') + '</b><span class="dim">Rating</span></div><div class="stat"><b>' + ti.ch.pct + ' %</b><span class="dim">Chémia</span></div><div class="stat"><b>' + filled + '/11</b><span class="dim">Hráči</span></div></div>' +
      '<div class="row" style="margin-top:8px"><div class="grow"><select onchange="FM9a(\'form\',this.value)">' + FORM_KEYS.map(function (f) { return '<option' + (f === S.form ? ' selected' : '') + '>' + f + '</option>'; }).join('') + '</select></div>' +
      '<button class="pr" onclick="FM9a(\'auto\',\'rating\')">Auto: rating</button><button class="gd" onclick="FM9a(\'auto\',\'chem\')">Auto: chémia</button></div></div>';
    h += pitch;
    h += '<div class="u9-box"><h3>Striedačky</h3><div class="cards">' + S.bench.map(function (u, i) {
      const c = u ? cardByU(u) : null;
      return c ? '<div onclick="FM9a(\'bench\',' + i + ')">' + cardHtml(c, { sz: 'xs' }) + '</div>' : '<div class="empty" style="font-size:8.6px;color:#fff9;border-color:#ffffff44;cursor:pointer" onclick="FM9a(\'bench\',' + i + ')">+</div>';
    }).join('') + '</div><div class="row" style="margin-top:8px"><button class="dg" onclick="FM9a(\'clearLineup\')">Vyčistiť zostavu</button></div></div>';
    if (!S.cards.length) h += '<div class="u9-box">Zatiaľ nemáš žiadnych hráčov. Otvor balíčky v Obchode.</div>';
    return h;
  }
  function pickerList(slotIdx, bench) {
    const used = usedSet();
    const f = UI.picker || {};
    const q = norm(f.q || '');
    const slot = bench ? null : slotsOf(S.form)[slotIdx];
    let list = S.cards.filter(function (c) { return !q || norm(DB.byId[c.p].name).indexOf(q) >= 0 || norm(DB.byId[c.p].club).indexOf(q) >= 0; });
    list.forEach(function (c) { c._fit = slot ? fitInfo(slot, DB.byId[c.p]) : { ok: true, pen: 0 }; });
    list.sort(function (a, b) { return (slot ? (b._fit.ok ? 1 : 0) - (a._fit.ok ? 1 : 0) : 0) || b.o - a.o; });
    return list.slice(0, 40);
  }
  function openPicker(slotIdx, bench) {
    UI.picker = { slot: slotIdx, bench: !!bench, q: '' };
    renderPicker();
  }
  function renderPicker() {
    const f = UI.picker; if (!f) return;
    const slot = f.bench ? null : slotsOf(S.form)[f.slot];
    const cur = f.bench ? S.bench[f.slot] : S.lineup[f.slot];
    const list = pickerList(f.slot, f.bench);
    const used = usedSet();
    let h = '<h3>' + (f.bench ? 'Striedačka ' + (f.slot + 1) : 'Pozícia ' + slot) + '</h3><div class="row"><div class="grow"><input placeholder="Hľadať meno / klub" value="' + esc(f.q) + '" oninput="FM9a(\'pq\',this.value)"></div>' + (cur ? '<button class="dg" onclick="FM9a(\'pRemove\')">Odobrať</button>' : '') + '<button onclick="FM9a(\'closeModal\')">Zavrieť</button></div>';
    if (!S.cards.length) h += '<p class="dim">Nemáš žiadne karty.</p>';
    h += '<div class="list" style="margin-top:8px">' + list.map(function (c) {
      const p = DB.byId[c.p];
      const where = used[c.u] ? (S.lineup.indexOf(c.u) >= 0 ? 'v zostave' : 'na lavičke') : '';
      return '<div class="li" onclick="FM9a(\'pPick\',' + c.u + ')">' + cardHtml(c, { sz: 'xs' }) + '<div class="grow"><b>' + esc(p.name) + '</b><div class="dim">' + p.pos + (p.alt.length ? ' / ' + p.alt.join(', ') : '') + ' • ' + esc(p.club) + '</div><div class="dim">' + esc(p.nat) + ' • ' + esc(LGBY[p.lg].n) + '</div>' + (slot && !c._fit.ok ? '<div class="bad dim">Mimo pozície (−' + c._fit.pen + ')</div>' : '') + (where ? '<div class="dim">' + where + '</div>' : '') + '</div></div>';
    }).join('') + '</div>';
    UI.modal = h; renderModal();
  }
  function pickerPick(u) {
    const f = UI.picker; if (!f) return;
    const card = cardByU(u); if (!card) return;
    const arr = f.bench ? S.bench : S.lineup;
    const prev = arr[f.slot] || 0;
    const li = S.lineup.indexOf(u), bi = S.bench.indexOf(u);
    if (li >= 0) S.lineup[li] = 0;
    if (bi >= 0) S.bench[bi] = 0;
    arr[f.slot] = u;
    if (prev && prev !== u) {
      if (li >= 0 && !(arr === S.lineup && li === f.slot)) S.lineup[li] = prev;
      else if (bi >= 0 && !(arr === S.bench && bi === f.slot)) S.bench[bi] = prev;
    }
    fixLineup();
    UI.picker = null; UI.modal = null; persist(); render();
  }

  // ------------------------------------------------------------------
  //  ZBIERKA
  // ------------------------------------------------------------------
  function lgOptions(sel, all) {
    let h = '<option value="">' + (all || 'Všetky ligy') + '</option>';
    LGDEF.forEach(function (l) { h += '<option value="' + l.k + '"' + (sel === l.k ? ' selected' : '') + '>' + esc(l.n) + (l.t === 2 ? ' (2. liga)' : '') + ' – ' + l.c + '</option>'; });
    return h;
  }
  function natOptions(sel) {
    let h = '<option value="">Všetky krajiny</option>';
    NATS.slice().sort().forEach(function (n) { h += '<option value="' + n + '"' + (sel === n ? ' selected' : '') + '>' + (NATN[n] || n) + ' (' + n + ')</option>'; });
    return h;
  }
  function posOptions(sel) {
    let h = '<option value="">Všetky pozície</option>';
    POS_OK.forEach(function (n) { h += '<option' + (sel === n ? ' selected' : '') + '>' + n + '</option>'; });
    return h;
  }
  function rarOptions(sel) {
    const o = [['', 'Všetky rarity'], ['common', 'Bežné'], ['rare', 'Rare'], ['special', 'Špeciálne (všetky)'], ['bronze', 'Bronz'], ['silver', 'Striebro'], ['gold', 'Zlato']].concat(PROMO.map(function (x) { return ['sp:' + x[0], x[1]]; }));
    return o.map(function (x) { return '<option value="' + x[0] + '"' + (sel === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('');
  }
  function sortOptions(sel) {
    return [['od', 'Rating ↓'], ['oa', 'Rating ↑'], ['pd', 'Cena ↓'], ['pa', 'Cena ↑'], ['nm', 'Meno A–Z']].map(function (x) { return '<option value="' + x[0] + '"' + (sel === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('');
  }
  function filterBox(ns, f, extra) {
    const set = function (k) { return "FM9a('fset','" + ns + "','" + k + "',this.value)"; };
    return '<div class="u9-box"><input placeholder="Hľadať hráča alebo klub…" value="' + esc(f.q) + '" onchange="' + set('q') + '">' +
      '<div class="grid2" style="margin-top:6px"><select onchange="' + set('lg') + '">' + lgOptions(f.lg) + '</select><select onchange="' + set('pos') + '">' + posOptions(f.pos) + '</select>' +
      '<select onchange="' + set('nat') + '">' + natOptions(f.nat) + '</select><select onchange="' + set('rar') + '">' + rarOptions(f.rar) + '</select>' +
      '<input type="number" placeholder="Rating od" value="' + esc(f.omin) + '" onchange="' + set('omin') + '"><input type="number" placeholder="Rating do" value="' + esc(f.omax) + '" onchange="' + set('omax') + '">' +
      '<input type="number" placeholder="Cena od" value="' + esc(f.pmin) + '" onchange="' + set('pmin') + '"><input type="number" placeholder="Cena do" value="' + esc(f.pmax) + '" onchange="' + set('pmax') + '">' +
      (extra || '') + '<select onchange="' + set('sort') + '">' + sortOptions(f.sort) + '</select></div>' +
      '<div class="row" style="margin-top:6px"><button onclick="FM9a(\'freset\',\'' + ns + '\')">Zrušiť filtre</button></div></div>';
  }
  function collFiltered() {
    const f = UI.coll, q = norm(f.q);
    const omin = num(f.omin) || 0, omax = num(f.omax) || 99, pmin = num(f.pmin) || 0, pmax = num(f.pmax) || 1e12;
    const out = [];
    S.cards.forEach(function (c) {
      const p = DB.byId[c.p];
      if (f.lg && p.lg !== f.lg) return;
      if (f.pos && p.pos !== f.pos && p.alt.indexOf(f.pos) < 0) return;
      if (f.nat && p.nat !== f.nat) return;
      if (c.o < omin || c.o > omax) return;
      if (q && norm(p.name).indexOf(q) < 0 && norm(p.club).indexOf(q) < 0) return;
      const sp = RAR[c.r].sp, w = f.rar;
      if (w === 'common' && (sp || c.r.charAt(1) !== 'c')) return;
      if (w === 'rare' && (sp || c.r.charAt(1) !== 'r')) return;
      if (w === 'special' && !sp) return;
      if (w && w.indexOf('sp:') === 0 && c.r !== w.slice(3)) return;
      if (w === 'bronze' && c.r.charAt(0) !== 'b') return;
      if (w === 'silver' && c.r.charAt(0) !== 's') return;
      if (w === 'gold' && c.r.charAt(0) !== 'g') return;
      const pr = cardPrice(c);
      if (pr < pmin || pr > pmax) return;
      out.push({ c: c, pr: pr });
    });
    const s = f.sort;
    out.sort(function (a, b) {
      if (s === 'od') return b.c.o - a.c.o || b.pr - a.pr;
      if (s === 'oa') return a.c.o - b.c.o || a.pr - b.pr;
      if (s === 'pd') return b.pr - a.pr;
      if (s === 'pa') return a.pr - b.pr;
      return DB.byId[a.c.p].name.localeCompare(DB.byId[b.c.p].name);
    });
    return out;
  }
  function viewColl() {
    const f = UI.coll;
    const list = collFiltered();
    const per = 24, pages = Math.max(1, Math.ceil(list.length / per));
    if (f.page >= pages) f.page = pages - 1;
    const used = usedSet();
    const selN = Object.keys(f.sel).length;
    let selSum = 0; Object.keys(f.sel).forEach(function (u) { const c = cardByU(+u); if (c) selSum += sellValue(c); });
    let h = filterBox('coll', f);
    h += '<div class="u9-box"><div class="row"><div class="grow dim">Nájdených: <b>' + list.length + '</b> • hodnota zbierky: ' + fc(S.cards.reduce(function (a, c) { return a + cardPrice(c); }, 0)) + '</div>' +
      '<button class="' + (f.mode ? 'gd' : '') + '" onclick="FM9a(\'collMode\')">' + (f.mode ? 'Výber zapnutý' : 'Výber kariet') + '</button></div>';
    if (f.mode) h += '<div class="row" style="margin-top:8px"><button class="pr" onclick="FM9a(\'collSelPage\')">Označiť stranu</button><button onclick="FM9a(\'collSelNone\')">Zrušiť výber</button><button class="dg" onclick="FM9a(\'collSell\')" ' + (selN ? '' : 'disabled') + '>Predať (' + selN + ') za ' + fc(selSum) + '</button></div>';
    h += '<div class="row" style="margin-top:8px"><button onclick="FM9a(\'sellFodder\')">Predať nepoužité bronzové karty</button></div></div>';
    h += '<div class="cards" style="justify-content:center">' + list.slice(f.page * per, f.page * per + per).map(function (x) {
      const sel = !!f.sel[x.c.u];
      return cardBox(x.c, { sz: 'sm', price: x.pr, sel: sel, click: "FM9a('collTap'," + x.c.u + ")", sub: used[x.c.u] ? (S.lineup.indexOf(x.c.u) >= 0 ? 'v zostave' : 'lavička') : '' });
    }).join('') + '</div>';
    if (!list.length) h += '<div class="u9-box dim">Nič nezodpovedá filtrom.</div>';
    h += '<div class="row" style="justify-content:center;margin-top:10px"><button onclick="FM9a(\'collPage\',-1)" ' + (f.page > 0 ? '' : 'disabled') + '>◀</button><span class="dim">' + (f.page + 1) + ' / ' + pages + '</span><button onclick="FM9a(\'collPage\',1)" ' + (f.page < pages - 1 ? '' : 'disabled') + '>▶</button></div>';
    return h;
  }
  function cardDetail(u) {
    const c = cardByU(u); if (!c) return;
    const p = DB.byId[c.p], st = cardStats(c), R = RAR[c.r];
    const labels = p.pos === 'GK' ? STG : STN;
    const used = usedSet();
    statsOf(p);
    const h = '<div class="row" style="justify-content:center">' + cardHtml(c, { sz: 'lg' }) + '</div><h3 style="text-align:center;margin-top:10px">' + esc(p.name) + '</h3>' +
      '<div class="dim" style="text-align:center">' + esc(R.n) + ' • ' + p.pos + (p.alt.length ? ' / ' + p.alt.join(', ') : '') + ' • ' + esc(p.club) + ' • ' + esc(LGBY[p.lg].n) + ' • ' + esc(NATN[p.nat] || p.nat) + ' • ' + p.age + ' r.</div>' +
      '<div class="grid3" style="margin-top:8px">' + st.map(function (v, i) { return '<div class="stat"><b>' + v + '</b><span class="dim">' + labels[i] + '</span></div>'; }).join('') + '</div>' +
      '<div class="row" style="margin-top:8px;justify-content:center"><span class="pill">Skill moves ' + '★'.repeat(p.sm || 1) + '</span><span class="pill">Slabá noha ' + '★'.repeat(p.wf || 3) + '</span></div>' +
      '<div class="row" style="margin-top:8px;justify-content:center"><span class="pill">Trhová cena: ' + fc(cardPrice(c)) + '</span><span class="pill">Predaj: ' + fc(sellValue(c)) + '</span></div>' +
      '<div class="row" style="margin-top:12px;justify-content:center"><button class="pr" onclick="FM9a(\'toLineup\',' + u + ')">Do zostavy</button><button class="dg" onclick="FM9a(\'sellOne\',' + u + ')">Predať</button><button onclick="FM9a(\'closeModal\')">Zavrieť</button></div>';
    setModal(h);
  }
  function toLineup(u) {
    const c = cardByU(u); if (!c) return;
    const slots = slotsOf(S.form);
    if (S.lineup.indexOf(u) >= 0) { toast('Hráč už je v zostave.'); return; }
    let bi = S.bench.indexOf(u); if (bi >= 0) S.bench[bi] = 0;
    const p = DB.byId[c.p];
    let best = -1, bs = -1e9;
    slots.forEach(function (s, i) {
      const f = fitInfo(s, p);
      const cur = S.lineup[i] ? cardByU(S.lineup[i]) : null;
      let sc = (f.ok ? 100 : -f.pen) + (cur ? (c.o - cur.o) : 40);
      if (cur && c.o <= cur.o && f.ok) sc -= 200;
      if (sc > bs) { bs = sc; best = i; }
    });
    if (best < 0) return;
    const old = S.lineup[best]; S.lineup[best] = u;
    if (old) { const k = S.bench.indexOf(0); if (k >= 0) S.bench[k] = old; }
    fixLineup(); persist(); UI.modal = null; toast('Hráč pridaný do zostavy.'); render();
  }

  // ------------------------------------------------------------------
  //  PRISPÔSOBENIE
  // ------------------------------------------------------------------
  const SWATCH = ['#e63946', '#ff7f11', '#ffd23f', '#2fbf71', '#1fa2ff', '#1c3faa', '#7b3fe4', '#ff5da2', '#ffffff', '#c9d1dc', '#444b57', '#0b0f19'];
  function viewCustom() {
    const c = S.club;
    const sw = function (key) { return SWATCH.map(function (x) { return '<button style="width:28px;height:28px;padding:0;border-radius:50%;background:' + x + ';border:2px solid ' + (c[key] === x ? '#fff' : '#0006') + '" onclick="FM9a(\'club\',\'' + key + '\',\'' + x + '\')"></button>'; }).join(''); };
    let h = '<div class="u9-box"><h3>Názov klubu</h3><input value="' + esc(c.name) + '" maxlength="24" onchange="FM9a(\'club\',\'name\',this.value)"></div>';
    h += '<div class="u9-box"><h3>Dres</h3><div class="row" style="justify-content:center">' + kitSvg(c.c1, c.c2, c.pat, 110) + '</div>' +
      '<h4>Hlavná farba</h4><div class="row">' + sw('c1') + '<input type="color" value="' + c.c1 + '" style="width:44px;height:30px;padding:0" onchange="FM9a(\'club\',\'c1\',this.value)"></div>' +
      '<h4>Druhá farba</h4><div class="row">' + sw('c2') + '<input type="color" value="' + c.c2 + '" style="width:44px;height:30px;padding:0" onchange="FM9a(\'club\',\'c2\',this.value)"></div>' +
      '<h4>Vzor</h4><div class="row">' + [['Jednofarebný', 0], ['Pruhy', 1], ['Pás', 2], ['Polovica', 3]].map(function (x) { return '<button class="' + (c.pat === x[1] ? 'pr' : '') + '" onclick="FM9a(\'club\',\'pat\',' + x[1] + ')">' + x[0] + '</button>'; }).join('') + '</div></div>';
    h += '<div class="u9-box"><h3>Ikona klubu</h3><div class="row">' + Array.from({ length: BADGES }, function (_, i) { return '<button style="padding:6px;background:' + (c.badge === i ? '#34e08a55' : '#16233a') + '" onclick="FM9a(\'club\',\'badge\',' + i + ')">' + badgeSvg(i, c.c1, c.c2, 38) + '</button>'; }).join('') + '</div></div>';
    h += '<div class="u9-box"><h3>Štatistiky</h3><div class="grid3"><div class="stat"><b>' + S.st.played + '</b><span class="dim">Zápasy</span></div><div class="stat"><b>' + S.st.w + '</b><span class="dim">Výhry</span></div><div class="stat"><b>' + S.st.l + '</b><span class="dim">Prehry</span></div><div class="stat"><b>' + S.st.gf + '</b><span class="dim">Góly</span></div><div class="stat"><b>' + S.st.packs + '</b><span class="dim">Balíčky</span></div><div class="stat"><b>' + S.cards.length + '</b><span class="dim">Karty</span></div></div><div class="row" style="margin-top:10px"><button class="dg" onclick="FM9a(\'reset\')">Resetovať Ultimate Team</button></div></div>';
    return h;
  }

  // ------------------------------------------------------------------
  //  OBCHOD
  // ------------------------------------------------------------------
  const KIND_N = { b: 'bronz', s: 'striebro', g: 'zlato', a: 'zmiešané', p: 'promo' };
  function packDesc(d) {
    return d.slots.map(function (s) {
      const o = s[2] || {};
      let nm = s[0] === 'p' ? (o.key && o.key !== 'any' ? RAR[o.key].n : 'špeciálna') : KIND_N[s[0]];
      if (o.f && o.f.lg) nm += ' ' + LGBY[o.f.lg].n; if (o.f && o.f.nat) nm += ' ' + (NATN[o.f.nat] || o.f.nat);
      if (o.f && o.f.grp) nm += ' ' + { G: 'brankári', D: 'obrancovia', M: 'stredopoliari', A: 'útočníci' }[o.f.grp];
      return s[1] + '× ' + nm + (o.min ? ' ' + o.min + '+' : '') + (o.rare === 1 ? ' rare' : '');
    }).join(' • ');
  }
  function packColors(d) {
    const m = /^(?:pr_|pickP)([a-z0-9]+?)(?:_[spm])?$/.exec(d.id);
    if (m && RAR[m[1]]) return [RAR[m[1]].a, RAR[m[1]].b];
    if (/^bronze/.test(d.id)) return ['#7a4a21', '#e9a866'];
    if (/^silver/.test(d.id)) return ['#6c7480', '#e9eef6'];
    if (/^pick/.test(d.id)) return ['#14509b', '#4cc3ff'];
    if (/^gu/.test(d.id)) return ['#5a1f9c', '#e56bff'];
    if (/^(mega|ultimate)/.test(d.id)) return ['#222', '#ffd24a'];
    return ['#a8841e', '#ffe27a'];
  }
  function packTile(d, cur) {
    const c = packCost(d, cur);
    const col = packColors(d);
    const odds = d.p85 != null && d.slots.some(function (x) { return x[0] !== 'b' && x[0] !== 's'; }) ? 'Šanca 85+: ' + (d.p85 < 0.02 ? '<2' : Math.round(d.p85 * 100)) + ' %' + (d.p90 > 0 ? ' • 90+: ' + (d.p90 < 0.02 ? '<2' : Math.round(d.p90 * 100)) + ' %' : '') : '';
    const can = cur === 'p' ? S.pts >= c : S.coins >= c;
    return '<div class="packt"><div class="pack" style="--pa:' + col[0] + ';--pb:' + col[1] + '">' + (d.pick ? '🎯' : '📦') + '</div><div class="grow"><b>' + esc(d.n) + '</b>' + (d.pick ? ' <span class="pill">výber 1 z ' + slotsCount(d) + '</span>' : ' <span class="pill">' + slotsCount(d) + ' kariet</span>') +
      '<div class="dim">' + esc(packDesc(d)) + '</div><div class="dim">' + odds + '</div></div><button class="' + (cur === 'p' ? 'gd' : 'pr') + '" ' + (can ? '' : 'style="opacity:.5"') + ' onclick="FM9a(\'buyPack\',\'' + d.id + '\',\'' + cur + '\')">' + (cur === 'p' ? '💎 ' : '🪙 ') + fc(c) + '</button></div>';
  }
  const BANDS = [['all', 'Všetko'], ['a', 'do 25 000'], ['b', '25 – 100 tis.'], ['c', '100 – 500 tis.'], ['d', '500 tis.+']];
  function inBand(c, b) { return b === 'all' || (b === 'a' && c <= 25000) || (b === 'b' && c > 25000 && c <= 100000) || (b === 'c' && c > 100000 && c <= 500000) || (b === 'd' && c > 500000); }
  const COIN_PACKS = [[5000, '0,99 €'], [15000, '2,49 €'], [40000, '5,99 €'], [100000, '12,99 €'], [300000, '29,99 €'], [1000000, '79,99 €']];
  const PTS_PACKS = [[100, '0,99 €'], [250, '1,99 €'], [600, '4,49 €'], [1200, '8,99 €'], [2500, '17,99 €'], [6500, '44,99 €']];

  function viewShop() {
    computeCosts();
    let h = subBar('shop', [['basic', 'Základné'], ['pick', 'Výber hráča'], ['promo', 'Promo'], ['pts', 'Za body'], ['cur', 'Mena'], ['inbox', 'Moje balíčky (' + S.inbox.length + ')']]);
    const sub = UI.sub.shop;
    if (S.pick) h += '<div class="u9-box">Máš rozpracovaný balíček s výberom. <button class="pr" onclick="FM9a(\'resumePick\')">Pokračovať</button></div>';
    if (sub === 'basic') h += '<div class="list">' + PACKS.filter(function (d) { return d.sec === 'basic'; }).map(function (d) { return packTile(d, 'c'); }).join('') + '</div>';
    else if (sub === 'pick') {
      h += '<div class="dim" style="margin-bottom:8px">V týchto balíčkoch si z 3 alebo 5 kariet vyberieš jednu.</div><div class="list">' + PACKS.filter(function (d) { return d.sec === 'pick'; }).sort(function (a, b) { return packCost(a, 'c') - packCost(b, 'c'); }).map(function (d) { return packTile(d, 'c'); }).join('') + '</div>';
    } else if (sub === 'promo') {
      h += '<div class="u9-sub">' + BANDS.map(function (b) { return '<button class="' + (UI.promoBand === b[0] ? 'on' : '') + '" onclick="FM9a(\'band\',\'' + b[0] + '\')">' + b[1] + '</button>'; }).join('') + '</div>';
      const list = PACKS.filter(function (d) { return d.sec === 'promo' && inBand(packCost(d, 'c'), UI.promoBand); }).sort(function (a, b) { return packCost(a, 'c') - packCost(b, 'c'); });
      const groups = {}; const order = [];
      list.forEach(function (d) { if (!groups[d.grp]) { groups[d.grp] = []; order.push(d.grp); } groups[d.grp].push(d); });
      if (!list.length) h += '<div class="u9-box dim">V tomto cenovom pásme nie sú žiadne balíčky.</div>';
      order.forEach(function (gn) { h += '<h4>' + esc(gn) + '</h4><div class="list">' + groups[gn].map(function (d) { return packTile(d, 'c'); }).join('') + '</div>'; });
    } else if (sub === 'pts') {
      h += '<div class="dim" style="margin-bottom:8px">Za body (💎) kúpiš vybrané prémiové balíčky.</div><div class="list">' + PTS_IDS.filter(function (id) { return PACKBY[id]; }).map(function (id) { return packTile(PACKBY[id], 'p'); }).join('') + '</div>';
    } else if (sub === 'cur') {
      h += '<div class="u9-box"><b>Testovací režim:</b> <span class="dim">platba zatiaľ nie je napojená – po kliknutí sa mena len pripíše.</span></div><h3>🪙 Coiny</h3><div class="grid2">' + COIN_PACKS.map(function (x, i) { return '<div class="u9-box" style="text-align:center;margin:0"><div style="font-size:20px;font-weight:900">🪙 ' + fc(x[0]) + '</div><button class="pr" style="margin-top:6px" onclick="FM9a(\'buyCur\',\'c\',' + i + ')">' + x[1] + '</button></div>'; }).join('') + '</div>' +
        '<h3 style="margin-top:14px">💎 Body</h3><div class="grid2">' + PTS_PACKS.map(function (x, i) { return '<div class="u9-box" style="text-align:center;margin:0"><div style="font-size:20px;font-weight:900">💎 ' + fc(x[0]) + '</div><button class="gd" style="margin-top:6px" onclick="FM9a(\'buyCur\',\'p\',' + i + ')">' + x[1] + '</button></div>'; }).join('') + '</div>';
    } else {
      if (!S.inbox.length) h += '<div class="u9-box dim">Nemáš žiadne neotvorené balíčky. Získaš ich za SBC, divízie, draft a úlohy.</div>';
      h += '<div class="list">' + S.inbox.map(function (x, i) {
        const d = PACKBY[x.id]; if (!d) return '';
        const col = packColors(d);
        return '<div class="packt"><div class="pack" style="--pa:' + col[0] + ';--pb:' + col[1] + '">' + (d.pick ? '🎯' : '📦') + '</div><div class="grow"><b>' + esc(d.n) + '</b><div class="dim">' + esc(packDesc(d)) + '</div></div><button class="pr" onclick="FM9a(\'openInbox\',' + i + ')">Otvoriť</button></div>';
      }).join('') + '</div>';
      if (S.inbox.length > 1) h += '<div class="row" style="margin-top:10px"><button class="gd" onclick="FM9a(\'openAll\')">Otvoriť všetky rýchlo</button></div>';
    }
    return h;
  }

  // ------------------------------------------------------------------
  //  OTVÁRANIE BALÍČKOV
  // ------------------------------------------------------------------
  function bestOf(cards) {
    let b = cards[0];
    cards.forEach(function (c) { if ((RAR[c.r].sp ? 1000 : 0) + c.o > (RAR[b.r].sp ? 1000 : 0) + b.o) b = c; });
    return b;
  }
  function startOpen(d) {
    const raw = openPackDef(d);
    S.st.packs++; objAdd('open', 1);
    if (d.pick) {
      S.pick = { id: d.id, cards: raw };
      UI.po = { def: d, cards: raw, stage: 'pack', i: 0, pick: true, sel: -1, sell: {} };
    } else {
      const cards = raw.map(addCard);
      cards.sort(function (a, b) { return ((RAR[a.r].sp ? 1000 : 0) + a.o) - ((RAR[b.r].sp ? 1000 : 0) + b.o); });
      UI.po = { def: d, cards: cards, stage: 'pack', i: 0, pick: false, sel: -1, sell: {} };
    }
    persist(); renderPO();
  }
  function renderPO() {
    const po = UI.po; const el = g('u9-modal');
    if (!po) { renderModal(); return; }
    const best = bestOf(po.cards), col = RAR[best.r].b;
    let h = '<div class="mdl" style="background:#050912f2;align-items:center"><div style="width:100%;max-width:520px;text-align:center">';
    if (po.stage === 'pack' || po.stage === 'shake' || po.stage === 'flash') {
      const pc = packColors(po.def);
      h += '<h3>' + esc(po.def.n) + '</h3><div class="row" style="justify-content:center;margin:20px 0"><div class="pack big ' + (po.stage === 'shake' ? 'shake' : '') + (po.stage === 'flash' ? ' flash' : '') + '" style="--pa:' + pc[0] + ';--pb:' + pc[1] + ';--g:' + col + '" ' + (po.stage === 'pack' ? 'onclick="FM9a(\'poGo\')"' : '') + '>' + (po.pick ? '🎯' : '📦') + '</div></div>' +
        (po.stage === 'pack' ? '<button class="pr" onclick="FM9a(\'poGo\')">Otvoriť</button> <button onclick="FM9a(\'poSkip\')">Preskočiť animáciu</button>' : '<div class="dim">Otváram…</div>');
    } else if (po.stage === 'reveal') {
      const c = po.cards[po.i];
      h += '<div class="dim">' + (po.i + 1) + ' / ' + po.cards.length + '</div><div class="row flip" style="justify-content:center;margin:16px 0" onclick="FM9a(\'poNext\')">' + cardHtml(c, { sz: 'xl' }) + '</div>' +
        '<h3>' + esc(DB.byId[c.p].name) + '</h3><div class="dim">' + esc(RAR[c.r].n) + ' • ' + fc(cardPrice(c)) + ' coinov</div>' +
        '<div class="row" style="justify-content:center;margin-top:14px"><button class="pr" onclick="FM9a(\'poNext\')">' + (po.i + 1 < po.cards.length ? 'Ďalšia karta' : 'Zhrnutie') + '</button><button onclick="FM9a(\'poSum\')">Preskočiť</button></div>';
    } else if (po.stage === 'choose') {
      h += '<h3>Vyber jednu kartu</h3><div class="row" style="justify-content:center;gap:10px">' + po.cards.map(function (c, i) { return '<div class="cwrap flip">' + cardHtml(c, { sz: 'sm', sel: po.sel === i, click: "FM9a('poSel'," + i + ")" }) + '<div class="price">' + fc(cardPrice(c)) + '</div></div>'; }).join('') + '</div>' +
        '<div class="row" style="justify-content:center;margin-top:14px"><button class="pr" ' + (po.sel >= 0 ? '' : 'disabled') + ' onclick="FM9a(\'poTake\')">Vybrať kartu</button></div>';
    } else {
      const sel = po.cards.filter(function (c) { return po.sell[c.u]; });
      const sum = sel.reduce(function (a, c) { return a + sellValue(c); }, 0);
      h += '<h3>Získané karty</h3><div class="row" style="justify-content:center;gap:8px">' + po.cards.map(function (c) { return '<div class="cwrap">' + cardHtml(c, { sz: 'sm', sel: !!po.sell[c.u], click: "FM9a('poToggle'," + c.u + ")" }) + '<div class="price">' + fc(cardPrice(c)) + '</div><small>' + (po.sell[c.u] ? 'predať' : 'ponechať') + '</small></div>'; }).join('') + '</div>' +
        '<div class="dim" style="margin-top:8px">Ťuknutím označíš kartu na predaj.</div><div class="row" style="justify-content:center;margin-top:10px"><button class="dg" ' + (sel.length ? '' : 'disabled') + ' onclick="FM9a(\'poSell\')">Predať vybrané (' + sel.length + ') za ' + fc(sum) + '</button><button class="pr" onclick="FM9a(\'poDone\')">Hotovo</button></div>';
    }
    h += '</div></div>';
    el.innerHTML = h;
  }
  function poGo() {
    const po = UI.po; if (!po || po.stage !== 'pack') return;
    po.stage = 'shake'; renderPO();
    setTimeout(function () { if (UI.po !== po) return; po.stage = 'flash'; renderPO(); setTimeout(function () { if (UI.po !== po) return; po.stage = po.pick ? 'choose' : 'reveal'; renderPO(); }, 950); }, 800);
  }

  // ------------------------------------------------------------------
  //  TRH
  // ------------------------------------------------------------------
  function viewMarket() {
    const f = UI.mk;
    const q = { q: f.q, lg: f.lg, pos: f.pos, nat: f.nat, rar: f.rar, omin: num(f.omin) || 0, omax: num(f.omax) || 99, pmin: num(f.pmin) || 0, pmax: num(f.pmax) || 1e12, sort: f.sort };
    const res = marketSearch(q);
    UI.mkRes = res;
    const per = 20, pages = Math.max(1, Math.ceil(res.length / per));
    if (f.page >= pages) f.page = pages - 1;
    let h = '<div class="u9-box dim">Na trhu nakúpiš akéhokoľvek hráča za trhovú cenu. Cena závisí od ratingu, štatistík, pozície a rarity a mierne sa mení podľa dopytu. Predaj kariet je s 5 % poplatkom.</div>';
    h += filterBox('mk', f);
    h += '<div class="dim" style="margin-bottom:6px">Výsledkov: <b>' + res.length + '</b></div><div class="list">';
    res.slice(f.page * per, f.page * per + per).forEach(function (x, i) {
      const p = DB.byId[x.c.p], idx = f.page * per + i;
      h += '<div class="li" onclick="FM9a(\'mkDetail\',' + idx + ')">' + cardHtml(x.c, { sz: 'xs' }) + '<div class="grow"><b>' + esc(p.name) + '</b><div class="dim">' + p.pos + ' • ' + esc(p.club) + '</div><div class="dim">' + esc(RAR[x.c.r].n) + ' • ' + esc(LGBY[p.lg].s) + ' • ' + esc(p.nat) + '</div></div><button class="' + (S.coins >= x.price ? 'pr' : '') + '" onclick="event.stopPropagation();FM9a(\'mkBuy\',' + idx + ')">🪙 ' + fc(x.price) + '</button></div>';
    });
    h += '</div><div class="row" style="justify-content:center;margin-top:10px"><button onclick="FM9a(\'mkPage\',-1)" ' + (f.page > 0 ? '' : 'disabled') + '>◀</button><span class="dim">' + (f.page + 1) + ' / ' + pages + '</span><button onclick="FM9a(\'mkPage\',1)" ' + (f.page < pages - 1 ? '' : 'disabled') + '>▶</button></div>';
    return h;
  }
  function mkDetail(idx) {
    const x = (UI.mkRes || [])[idx]; if (!x) return;
    const c = x.c, p = DB.byId[c.p], st = cardStats(c), labels = p.pos === 'GK' ? STG : STN;
    statsOf(p);
    setModal('<div class="row" style="justify-content:center">' + cardHtml(c, { sz: 'lg' }) + '</div><h3 style="text-align:center;margin-top:10px">' + esc(p.name) + '</h3><div class="dim" style="text-align:center">' + esc(RAR[c.r].n) + ' • ' + p.pos + (p.alt.length ? ' / ' + p.alt.join(', ') : '') + ' • ' + esc(p.club) + ' • ' + esc(LGBY[p.lg].n) + ' • ' + p.age + ' r.</div>' +
      '<div class="grid3" style="margin-top:8px">' + st.map(function (v, i) { return '<div class="stat"><b>' + v + '</b><span class="dim">' + labels[i] + '</span></div>'; }).join('') + '</div>' +
      '<div class="row" style="margin-top:12px;justify-content:center"><button class="pr" onclick="FM9a(\'mkBuy\',' + idx + ')">Kúpiť za ' + fc(x.price) + '</button><button onclick="FM9a(\'closeModal\')">Zavrieť</button></div>');
  }

  // ------------------------------------------------------------------
  //  SBC UI
  // ------------------------------------------------------------------
  function rewardText(rw) {
    const o = [];
    if (rw.coins) o.push('🪙 ' + fc(rw.coins));
    if (rw.pts) o.push('💎 ' + rw.pts);
    (rw.packs || []).forEach(function (id) { o.push('📦 ' + (PACKBY[id] || { n: id }).n); });
    return o.join(' • ');
  }
  function viewSbc() {
    let h = subBar('sbc', [['sbc', 'SBC úlohy'], ['obj', 'Odmeny a ciele']]);
    if (UI.sub.sbc === 'obj') return h + viewObj();
    const cats = [];
    SBCS.forEach(function (d) { if (cats.indexOf(d.cat) < 0) cats.push(d.cat); });
    cats.forEach(function (cat) {
      h += '<h4>' + esc(cat) + '</h4><div class="list">';
      SBCS.filter(function (d) { return d.cat === cat; }).forEach(function (d) {
        const av = sbcAvailable(d);
        const repT = { o: 'jednorazové', d: 'raz denne', w: 'raz týždenne', u: 'opakovateľné' }[d.rep];
        h += '<div class="packt" style="opacity:' + (av ? 1 : 0.55) + '"><div class="grow"><b>' + esc(d.n) + '</b> <span class="pill">' + repT + '</span><div class="dim">' + esc(d.desc || '') + ' ' + d.req.map(sbcReqText).join(' • ') + '</div><div class="price">' + esc(rewardText(d.rw)) + '</div></div>' +
          (av ? '<button class="pr" onclick="FM9a(\'sbcOpen\',\'' + d.id + '\')">Otvoriť</button>' : '<span class="ok">✔ Splnené</span>') + '</div>';
      });
      h += '</div>';
    });
    return h;
  }
  function viewObj() {
    let h = '';
    [['d', 'Denné ciele'], ['m', 'Míľniky']].forEach(function (sc) {
      h += '<h4>' + sc[1] + '</h4><div class="list">';
      OBJ.filter(function (o) { return o.sc === sc[0]; }).forEach(function (o) {
        const pr = objProg(o), done = !!S.obj.cl[o.id], can = pr >= o.n && !done;
        h += '<div class="packt"><div class="grow"><b>' + esc(o.x) + '</b><div class="bar" style="margin:5px 0"><i style="width:' + Math.round(pr / o.n * 100) + '%;background:#34e08a"></i></div><div class="dim">' + pr + ' / ' + o.n + ' • ' + esc(rewardText(o.rw)) + '</div></div>' +
          (done ? '<span class="ok">✔</span>' : '<button class="' + (can ? 'pr' : '') + '" ' + (can ? '' : 'disabled') + ' onclick="FM9a(\'claim\',\'' + o.id + '\')">Vybrať</button>') + '</div>';
      });
      h += '</div>';
    });
    return h;
  }
  function sbcCards() { return (UI.sbc ? UI.sbc.sel : []).map(cardByU).filter(Boolean); }
  function sbcDef() { return SBCS.filter(function (d) { return UI.sbc && d.id === UI.sbc.id; })[0]; }
  function renderSbc() {
    const d = sbcDef(); if (!d) return;
    const cards = sbcCards();
    const ev = sbcEval(d, cards);
    let h = '<h3>' + esc(d.n) + '</h3><div class="dim">' + esc(d.desc || '') + '</div><div class="list" style="margin:8px 0">' + ev.items.map(function (x) { return '<div class="' + (x.ok ? 'ok' : 'bad') + '" style="font-size:13px">' + (x.ok ? '✔ ' : '✘ ') + esc(x.t) + (x.cur ? ' <span class="dim">(teraz ' + esc(x.cur) + ')</span>' : '') + '</div>'; }).join('') + '</div>';
    h += '<div class="row" style="margin:6px 0"><span class="pill">Rating ' + ev.rating + '</span><span class="pill">Chémia ' + ev.chem + ' %</span><span class="pill">Odmena: ' + esc(rewardText(d.rw)) + '</span></div>';
    h += '<div class="cards" style="justify-content:center;margin:8px 0">' + cards.map(function (c) { return '<div onclick="FM9a(\'sbcRm\',' + c.u + ')">' + cardHtml(c, { sz: 'xs' }) + '</div>'; }).join('') + '</div>';
    h += '<div class="row"><button onclick="FM9a(\'sbcAdd\')">+ Pridať hráčov</button><button class="gd" onclick="FM9a(\'sbcAuto\')">Auto výber</button><button onclick="FM9a(\'sbcClear\')">Vyčistiť</button></div>';
    h += '<div class="row" style="margin-top:6px"><label class="dim"><input type="checkbox" style="width:auto" ' + (UI.sbc.incl ? 'checked' : '') + ' onchange="FM9a(\'sbcIncl\',this.checked)"> zahrnúť hráčov zo zostavy</label></div>';
    h += '<div class="row" style="margin-top:12px;justify-content:center"><button class="pr" ' + (ev.ok ? '' : 'disabled') + ' onclick="FM9a(\'sbcSubmit\')">Odovzdať</button><button onclick="FM9a(\'closeModal\')">Zavrieť</button></div>';
    UI.modal = h; renderModal();
  }
  function sbcAvail() {
    const used = usedSet(), sel = {};
    UI.sbc.sel.forEach(function (u) { sel[u] = 1; });
    return S.cards.filter(function (c) { return !sel[c.u] && (UI.sbc.incl || !used[c.u]); });
  }
  function renderSbcPick() {
    const d = sbcDef(); if (!d) return;
    const q = norm(UI.sbc.q || '');
    const list = sbcAvail().filter(function (c) { return !q || norm(DB.byId[c.p].name).indexOf(q) >= 0 || norm(DB.byId[c.p].club).indexOf(q) >= 0; }).sort(function (a, b) { return cardPrice(a) - cardPrice(b) || a.o - b.o; }).slice(0, 40);
    let h = '<h3>Pridať hráča (' + UI.sbc.sel.length + ' / ' + d.k + ')</h3><div class="row"><div class="grow"><input placeholder="Hľadať…" value="' + esc(UI.sbc.q || '') + '" oninput="FM9a(\'sbcQ\',this.value)"></div><button onclick="FM9a(\'sbcBack\')">Hotovo</button></div><div class="list" style="margin-top:8px">';
    h += list.map(function (c) { const p = DB.byId[c.p]; return '<div class="li" onclick="FM9a(\'sbcPick\',' + c.u + ')">' + cardHtml(c, { sz: 'xs' }) + '<div class="grow"><b>' + esc(p.name) + '</b><div class="dim">' + p.pos + ' • ' + esc(p.club) + ' • ' + esc(LGBY[p.lg].s) + ' • ' + esc(p.nat) + '</div></div><span class="price">' + fc(cardPrice(c)) + '</span></div>'; }).join('');
    h += '</div>';
    UI.modal = h; renderModal();
  }

  // ------------------------------------------------------------------
  //  HRAŤ
  // ------------------------------------------------------------------
  function viewPlay() {
    let h = subBar('play', [['div', 'Divízie'], ['draft', 'Draft'], ['fr', 'Priateľský'], ['stat', 'Štatistiky']]);
    const sub = UI.sub.play;
    if (sub === 'div') h += viewDiv();
    else if (sub === 'draft') h += viewDraft();
    else if (sub === 'fr') h += viewFriendly();
    else h += viewStats();
    return h;
  }
  function lineupOk() { fixLineup(); return S.lineup.every(Boolean); }
  function viewDiv() {
    const d = S.div, i = divInfo(d.lvl), ti = myTeamInfo();
    let h = '<div class="u9-box"><div class="row"><div class="grow"><h3 style="margin:0">Divízia ' + d.lvl + '</h3><div class="dim">' + (d.lvl === 1 ? 'Elitná divízia – najlepšie tímy' : 'Postup do divízie ' + (d.lvl - 1)) + '</div></div><div class="stat" style="min-width:70px"><b>' + (ti.full ? ti.rating : '—') + '</b><span class="dim">Rating</span></div><div class="stat" style="min-width:70px"><b>' + ti.ch.pct + '%</b><span class="dim">Chémia</span></div></div>' +
      '<div class="bar" style="margin:10px 0 4px;height:12px"><i style="width:' + Math.round(d.w / i.w * 100) + '%;background:#34e08a"></i></div><div class="dim">Výhry ' + d.w + ' / ' + i.w + ' potrebných • zápasov ' + d.g + ' / ' + i.g + '</div>' +
      '<div class="grid3" style="margin-top:8px"><div class="stat"><b class="ok">' + d.w + '</b><span class="dim">Výhry</span></div><div class="stat"><b>' + d.d + '</b><span class="dim">Remízy</span></div><div class="stat"><b class="bad">' + d.l + '</b><span class="dim">Prehry</span></div></div>' +
      '<div class="dim" style="margin-top:8px">Odmena za výhru: 🪙 ' + fc(i.win) + ' + 20 za gól. Pri postupe: balíček ' + esc((PACKBY[DIVPACK[d.lvl]] || { n: '' }).n) + ', 🪙 ' + fc(2000 + (10 - d.lvl) * 1500) + ', 💎 ' + (10 + (10 - d.lvl) * 10) + '. Súperi: rating ~' + Math.round(i.base) + '+.</div>' +
      '<div class="row" style="margin-top:10px"><button class="pr grow" style="padding:14px" onclick="FM9a(\'divPlay\')">▶ Hrať zápas</button></div>' + (ti.full ? '' : '<div class="bad dim" style="margin-top:6px">Najprv si zostav 11 hráčov (Tím → Zostava).</div>') + '</div>';
    if (d.hist.length) h += '<div class="u9-box"><h3>História sezón</h3>' + d.hist.slice(0, 6).map(function (x) { return '<div class="row dim"><span>Divízia ' + x.lvl + '</span><span class="grow">' + x.w + 'V ' + x.d + 'R ' + x.l + 'P</span><b class="' + (x.out === 'up' ? 'ok' : x.out === 'down' ? 'bad' : '') + '">' + (x.out === 'up' ? 'Postup' : x.out === 'down' ? 'Zostup' : 'Ostáva') + '</b></div>'; }).join('') + '</div>';
    return h;
  }
  function viewFriendly() {
    const ti = myTeamInfo();
    return '<div class="u9-box"><h3>Priateľský zápas</h3><div class="dim">Zápas mimo divízií. Ideálny na tréning a drobný zárobok. Súper sa vyberie podľa tvojho ratingu (' + (ti.full ? ti.rating : '—') + ').</div></div><div class="grid2">' + FRIEND.map(function (f) { return '<div class="u9-box" style="margin:0;text-align:center"><b>' + f.n + '</b><div class="dim">Odmena 🪙 ' + f.rw + '</div><button class="pr" style="margin-top:6px" onclick="FM9a(\'frPlay\',\'' + f.k + '\')">Hrať</button></div>'; }).join('') + '</div>';
  }
  function viewStats() {
    const s = S.st;
    return '<div class="u9-box"><h3>Štatistiky</h3><div class="grid3">' + [['Zápasy', s.played], ['Výhry', s.w], ['Remízy', s.d], ['Prehry', s.l], ['Góly', s.gf + ':' + s.ga], ['Úspešnosť', s.played ? Math.round(s.w / s.played * 100) + ' %' : '—'], ['Balíčky', s.packs], ['Predané', s.sold], ['Kúpené', s.bought], ['SBC', s.sbc], ['Drafty', s.drafts], ['Najlepší draft', s.dbest + ' výh.'], ['Zarobené', fc(s.earned)], ['Minuté', fc(s.spent)], ['Najlepšia div.', S.div.best]].map(function (x) { return '<div class="stat"><b style="font-size:15px">' + x[1] + '</b><span class="dim">' + x[0] + '</span></div>'; }).join('') + '</div></div>';
  }

  // ------------------------------------------------------------------
  //  DRAFT UI
  // ------------------------------------------------------------------
  function miniForm(f) {
    return '<div style="font-size:11px;color:#9fb0c9;text-align:center">' + FORMS[f].slice().reverse().map(function (r) { return r.join(' ') }).join('<br>') + '</div>';
  }
  function viewDraft() {
    const d = S.draft;
    if (!d) {
      return '<div class="u9-box"><h3>Draft</h3><div class="dim">Za vstupné si vyberieš 11 hráčov (z 5 kariet na každú pozíciu) a s týmto tímom hráš vyraďovací turnaj. Máš len jeden pokus – po prehre končíš. Čím viac výhier (max. 10), tým lepšia odmena.</div>' +
        '<div class="row" style="margin-top:10px"><button class="pr grow" onclick="FM9a(\'drStart\',\'c\')">Vstúpiť za 🪙 ' + fc(DRAFT_COST) + '</button><button class="gd grow" onclick="FM9a(\'drStart\',\'p\')">Za 💎 ' + DRAFT_PTS + '</button></div></div>' +
        '<div class="u9-box"><h3>Odmeny podľa výhier</h3>' + DRAFT_RW.map(function (r, i) { return '<div class="row dim"><b style="width:26px">' + i + '×</b><span class="grow">' + esc(rewardText(r)) + '</span></div>'; }).join('') + '</div>';
    }
    if (d.stage === 'form') return '<div class="u9-box"><h3>Vyber formáciu</h3><div class="grid2">' + d.forms.map(function (f) { return '<div class="u9-box" style="margin:0;text-align:center"><b>' + f + '</b>' + miniForm(f) + '<button class="pr" style="margin-top:6px" onclick="FM9a(\'drForm\',\'' + f + '\')">Vybrať</button></div>'; }).join('') + '</div></div>';
    if (d.stage === 'pick') {
      const slots = slotsOf(d.form), slot = slots[d.round];
      const cur = d.picks.slice();
      let h = '<div class="u9-box"><div class="row"><div class="grow"><h3 style="margin:0">Výber ' + (d.round + 1) + ' / 11</h3><div class="dim">Pozícia: <b>' + slot + '</b> • formácia ' + d.form + '</div></div><span class="pill">' + d.picks.filter(Boolean).length + ' vybraných</span></div></div>';
      const baseTi = teamInfo(cur, slots);
      h += '<div class="cards" style="justify-content:center;gap:10px">' + d.cands.map(function (c, i) {
        const t2 = cur.slice(); t2[d.round] = c;
        const ti2 = teamInfo(t2, slots);
        const dc = ti2.ch.pct - baseTi.ch.pct;
        return cardBox(c, { sz: 'sm', click: "FM9a('drPick'," + i + ")", price: 0, sub: 'chémia ' + (dc >= 0 ? '+' : '') + dc + ' %' });
      }).join('') + '</div>';
      h += '<div class="u9-box" style="margin-top:10px"><h4>Tvoj tím</h4>' + d.picks.map(function (c, i) { return c ? '<span class="pill">' + slots[i] + ' ' + esc(shortName(DB.byId[c.p].name)) + ' ' + c.o + '</span>' : ''; }).join('') + '</div>';
      return h;
    }
    const ti = draftTeamInfo();
    const rows = FORMS[d.form];
    let idx = 0;
    const pitch = '<div class="pitch">' + rows.map(function (r) { const it = r.map(function () { const hh = slotCardHtml(idx, ti).replace(/onclick="[^"]*"/, ''); idx++; return hh; }); return '<div class="prow">' + it.join('') + '</div>'; }).reverse().join('') + '</div>';
    let h = '<div class="u9-box"><div class="grid3"><div class="stat"><b>' + ti.rating + '</b><span class="dim">Rating</span></div><div class="stat"><b>' + ti.ch.pct + ' %</b><span class="dim">Chémia</span></div><div class="stat"><b>' + d.wins + ' / 10</b><span class="dim">Výhry</span></div></div></div>' + pitch;
    if (d.stage === 'play' && d.opp) {
      h += '<div class="u9-box"><h3>Zápas ' + (d.wins + 1) + ' / 10</h3><div class="row"><div class="grow"><b>' + esc(d.opp.name) + '</b><div class="dim">Rating ' + d.opp.rating + ' • chémia ' + d.opp.chem + ' % • ' + d.opp.form + '</div></div><button class="pr" onclick="FM9a(\'drPlay\')">▶ Hrať</button></div><div class="dim" style="margin-top:6px">Po prehre draft končí a dostaneš odmenu podľa počtu výhier.</div></div>';
    } else if (d.stage === 'over') {
      h += '<div class="u9-box"><h3>' + (d.wins >= 10 ? '🏆 Dokonalý draft!' : 'Draft skončil') + '</h3><div class="dim">Výhry: ' + d.wins + '. Odmena: ' + esc(rewardText(DRAFT_RW[Math.min(10, d.wins)])) + '</div><div class="row" style="margin-top:8px"><button class="gd grow" onclick="FM9a(\'drClaim\')">Vybrať odmenu</button></div></div>';
    }
    if (d.log.length) h += '<div class="u9-box"><h4>Odohrané</h4>' + d.log.map(function (x) { return '<div class="row dim"><span class="grow">' + esc(x.n) + '</span><b class="' + (x.w ? 'ok' : 'bad') + '">' + x.ga + ':' + x.gb + (x.pen ? ' (pen ' + x.pen[0] + ':' + x.pen[1] + ')' : '') + '</b></div>'; }).join('') + '</div>';
    return h;
  }

  // ------------------------------------------------------------------
  //  ZÁPAS (modal)
  // ------------------------------------------------------------------
  function matchPreview(kind, opp, extra) {
    const mine = kind === 'dr' ? draftTeamInfo() : myTeamInfo();
    UI.live = { kind: kind, opp: opp, extra: extra || {}, state: 'pre', mine: mine, min: 0, shown: [] };
    renderMatch();
  }
  function teamBox(name, rating, chem, form) {
    return '<div style="flex:1;text-align:center"><b>' + esc(name) + '</b><div class="dim">Rating ' + rating + ' • chémia ' + chem + ' %</div>' + (form ? '<div class="dim">' + form + '</div>' : '') + '</div>';
  }
  function renderMatch() {
    const L = UI.live; if (!L) return;
    const k = L.kind;
    let h = '<div class="row" style="justify-content:space-between">' + teamBox(S.club.name, L.mine.rating, L.mine.ch.pct, k === 'dr' ? S.draft.form : S.form) + '<div style="padding:0 6px">vs</div>' + teamBox(L.opp.name, L.opp.rating, L.opp.chem, L.opp.form) + '</div>';
    if (L.state === 'pre') {
      h += '<div class="row" style="margin-top:14px;justify-content:center"><button class="pr" onclick="FM9a(\'matchGo\',\'live\')">▶ Sledovať zápas</button><button class="gd" onclick="FM9a(\'matchGo\',\'quick\')">⏩ Rýchla simulácia</button></div><div class="row" style="margin-top:8px;justify-content:center"><button onclick="FM9a(\'matchClose\')">Zrušiť</button></div>';
      h += (k === 'dr' ? '<div class="dim" style="text-align:center;margin-top:8px">Vyraďovací zápas – remíza sa rieši penaltami.</div>' : '');
    } else {
      h += '<div class="score" id="u9-score">0 : 0</div><div class="dim" style="text-align:center" id="u9-clock">0\'</div><div class="feed" id="u9-feed" style="margin-top:8px"></div><div id="u9-after"></div>';
    }
    UI.modal = h; renderModal();
    if (L.state !== 'pre') updateMatch();
  }
  function evLine(e, res) {
    const mine = e.s === 'a';
    const nm = mine ? S.club.name : res.b;
    if (e.t === 'g') return '<div style="color:' + (mine ? '#34e08a' : '#ff9aa6') + '">⚽ ' + minuteLabel(e.m) + '\' <b>' + esc(e.p) + '</b>' + (e.a ? ' <span class="dim">(asist. ' + esc(e.a) + ')</span>' : '') + '</div>';
    if (e.t === 'y') return '<div class="dim">🟨 ' + minuteLabel(e.m) + '\' ' + esc(e.p) + '</div>';
    return '<div class="bad">🟥 ' + minuteLabel(e.m) + '\' ' + esc(e.p) + '</div>';
  }
  function updateMatch() {
    const L = UI.live; if (!L || !L.res) return;
    const res = L.res, m = L.min;
    const evs = res.ev.filter(function (e) { return e.m <= m; });
    let a = 0, b = 0; evs.forEach(function (e) { if (e.t === 'g') { if (e.s === 'a') a++; else b++; } });
    const sc = g('u9-score'); if (!sc) return;
    sc.textContent = a + ' : ' + b;
    g('u9-clock').textContent = (L.state === 'done' ? 'Koniec zápasu' : minuteLabel(m) + '\'');
    const feed = g('u9-feed');
    feed.innerHTML = evs.slice().reverse().map(function (e) { return evLine(e, res); }).join('') || '<div class="dim" style="text-align:center">Zápas sa rozbieha…</div>';
    if (L.state === 'done') {
      const st = res.st;
      const bar = function (a, b) { const t = Math.max(1, a + b); return '<div class="bar"><i style="width:' + (a / t * 100) + '%;background:#34e08a"></i><i style="width:' + (b / t * 100) + '%;background:#ff6b7a"></i></div>'; };
      const row = function (n, v) { return '<div class="row dim" style="justify-content:space-between"><b>' + v[0] + '</b><span>' + n + '</span><b>' + v[1] + '</b></div>' + bar(v[0], v[1]); };
      const mom = momOf(res);
      let h = '<div style="margin-top:10px">' + (res.pen ? '<div class="dim" style="text-align:center">Penalty: ' + res.pen[0] + ' : ' + res.pen[1] + '</div>' : '') + row('Držanie lopty %', st.poss) + row('Strely', st.sh) + row('Na bránku', st.sot) + row('Rohy', st.cor) + row('Fauly', st.fou) + (mom ? '<div class="dim" style="text-align:center;margin-top:6px">Hráč zápasu: <b>' + esc(mom) + '</b></div>' : '') + '</div>';
      const o = L.out || {};
      const won = res.win === 'a';
      h += '<div class="u9-box" style="margin-top:10px;text-align:center"><b class="' + (won ? 'ok' : res.win === null ? '' : 'bad') + '">' + (res.win === null ? 'Remíza' : won ? 'Výhra!' : 'Prehra') + '</b><div class="dim">' + esc(o.txt || '') + '</div></div>';
      if (o.end) h += '<div class="u9-box" style="text-align:center"><b>Sezóna divízie ' + o.end.lvl + ' skončila</b><div class="' + (o.end.out === 'up' ? 'ok' : o.end.out === 'down' ? 'bad' : '') + '">' + (o.end.out === 'up' ? (o.end.champ ? 'Elitná divízia dokončená!' : 'Postup do divízie ' + (o.end.lvl - 1) + '!') : o.end.out === 'down' ? 'Zostup do divízie ' + Math.min(10, o.end.lvl + 1) : 'Zostávaš v divízii ' + o.end.lvl) + '</div><div class="dim">' + esc(o.end.rw) + '</div></div>';
      h += '<div class="row" style="justify-content:center">' + (o.next ? '<button class="pr" onclick="FM9a(\'matchNext\')">' + esc(o.next) + '</button>' : '') + '<button onclick="FM9a(\'matchClose\')">Zavrieť</button></div>';
      g('u9-after').innerHTML = h;
    }
  }
  function matchGo(mode) {
    const L = UI.live; if (!L || L.state !== 'pre') return;
    let res, out = {};
    if (L.kind === 'dr') {
      res = draftPlay(L.opp);
      const won = draftApply(res);
      const d = S.draft;
      out.txt = won ? (d.wins >= 10 ? 'Postúpil si cez všetky kolá!' : 'Postupuješ do ďalšieho kola.') : 'Vypadol si z draftu.';
      if (d.stage === 'over') out.next = 'Vybrať odmenu'; else out.next = 'Ďalší zápas';
      out.draft = true;
    } else if (L.kind === 'fr') {
      res = playMatch(L.opp, {});
      recordStats(res);
      const rw = res.win === 'a' ? L.extra.f.rw : res.win === null ? Math.round(L.extra.f.rw / 3) : Math.round(L.extra.f.rw / 6);
      addCoins(rw + res.ga * 10);
      out.txt = '+' + fc(rw + res.ga * 10) + ' coinov';
    } else {
      res = playMatch(L.opp, {});
      const r = applyDivResult(res);
      out.txt = '+' + fc(r.coins) + ' coinov';
      out.end = r.end;
      out.next = r.end ? '' : 'Ďalší zápas';
    }
    persist();
    L.res = res; L.out = out; L.min = 0;
    if (mode === 'quick') { L.state = 'done'; L.min = 95; renderMatch(); renderTop(); return; }
    L.state = 'run'; renderMatch();
    L.timer = setInterval(function () {
      if (UI.live !== L) { clearInterval(L.timer); return; }
      L.min++;
      const last = res.ev.length ? res.ev[res.ev.length - 1].m : 0;
      if (L.min > Math.max(90, last)) { clearInterval(L.timer); L.state = 'done'; L.min = 95; updateMatch(); renderTop(); return; }
      updateMatch();
    }, 130);
  }
  function matchClose() {
    if (UI.live && UI.live.timer) clearInterval(UI.live.timer);
    UI.live = null; UI.modal = null; render();
  }

  // ------------------------------------------------------------------
  //  NOVÁ HRA
  // ------------------------------------------------------------------
  const STARTER = 'GK GK CB CB CB LB RB CDM CM CM CAM LM RM LW RW ST ST ST CB CM LB ST'.split(' ');
  function newGame() {
    S = freshState();
    const r = sr('starter|' + S.seed);
    const t2 = LGDEF.filter(function (l) { return l.t === 2; });
    const lgk = t2[Math.floor(r() * t2.length)].k;
    const used = {};
    STARTER.forEach(function (pos, i) {
      const home = i % 2 === 0;
      let p = null;
      for (let t = 0; t < 12; t++) {
        p = drawPlayer(46, 63, 0.02, home ? { pos: pos, lg: lgk } : { pos: pos }, r);
        if (!used[p.id]) break;
      }
      used[p.id] = 1;
      addCard(mkBase(p, false, r));
    });
    // pár stropných bronz kariet, aby bol začiatok hrateľný
    grantPack('bronze'); grantPack('bronze'); grantPack('silver');
    autoLineup('chem');
    persist();
  }
  let ROWS = null;
  function rowsFromGlobal() {
    const out = [];
    try {
      if (typeof database !== 'undefined' && database && database.length) {
        database.forEach(function (p) { out.push({ id: p.id, name: p.name, club: p.club, league: p.league, pos: p.pos, alt: p.alt, age: p.age, ovr: p.ovr }); });
      }
    } catch (e) { }
    return out;
  }
  function normRows(rows) {
    const out = [];
    const now = new Date('2026-09-12');
    rows.forEach(function (r) {
      if (r.gender && !/^men/i.test(String(r.gender).trim())) return;
      let age = r.age;
      if (age == null && r.birthdate) {
        const d = new Date(r.birthdate);
        if (!isNaN(d.getTime())) { age = now.getFullYear() - d.getFullYear(); if (now.getMonth() < d.getMonth()) age--; }
      }
      out.push({
        id: String(r.player_id != null ? r.player_id : r.id).trim(), club: String(r.club || '').trim(), league: String(r.league || '').trim(),
        name: String(r.common_name || '').trim() || [r.first_name, r.last_name].filter(Boolean).join(' ').trim() || String(r.name || '').trim(),
        pos: r.position != null ? r.position : r.pos, alt: r.alternate_positions != null ? r.alternate_positions : r.alt, age: age || 25,
        ovr: Number(r.overall_rating != null ? r.overall_rating : r.ovr)
      });
    });
    return out.filter(function (r) { return r.name && r.id; });
  }
  function initDB() {
    if (DB.ready) return;
    let rows = ROWS && ROWS.length ? normRows(ROWS) : [];
    if (!rows.length) rows = normRows(rowsFromGlobal());
    buildDB(rows);
  }

  // ------------------------------------------------------------------
  //  AKCIE
  // ------------------------------------------------------------------
  function confirmBox(msg) { try { return window.confirm(msg); } catch (e) { return true; } }
  const ACT = {
    menu: function () { closeUT(true); },
    tab: function (t) { UI.tab = t; render(); },
    sub: function (t, s) { UI.sub[t] = s; render(); },
    closeModal: function () { UI.picker = null; UI.modal = null; UI.sbc = null; render(); },
    fset: function (ns, k, v) { const f = ns === 'coll' ? UI.coll : UI.mk; f[k] = v; f.page = 0; render(); },
    freset: function (ns) {
      if (ns === 'coll') { const m = UI.coll.mode, s = UI.coll.sel; UI.coll = { q: '', lg: '', pos: '', nat: '', rar: '', omin: '', omax: '', pmin: '', pmax: '', sort: 'od', sel: s, mode: m, page: 0 }; }
      else UI.mk = { q: '', lg: '', pos: '', nat: '', rar: '', club: '', omin: '', omax: '', pmin: '', pmax: '', sort: 'pa', page: 0 };
      render();
    },
    form: function (f) { changeFormation(f); persist(); render(); },
    auto: function (m) { if (!S.cards.length) { toast('Nemáš žiadne karty.', 1); return; } autoLineup(m); persist(); render(); },
    clearLineup: function () { S.lineup = S.lineup.map(function () { return 0; }); S.bench = S.bench.map(function () { return 0; }); persist(); render(); },
    slot: function (i) { openPicker(i, false); },
    bench: function (i) { openPicker(i, true); },
    pq: function (v) { if (UI.picker) { UI.picker.q = v; renderPicker(); const el = document.querySelector('#u9-modal input'); if (el) { el.focus(); const l = el.value.length; try { el.setSelectionRange(l, l); } catch (e) { } } } },
    pRemove: function () { const f = UI.picker; if (!f) return; (f.bench ? S.bench : S.lineup)[f.slot] = 0; UI.picker = null; UI.modal = null; persist(); render(); },
    pPick: function (u) { pickerPick(u); },
    collMode: function () { UI.coll.mode = !UI.coll.mode; if (!UI.coll.mode) UI.coll.sel = {}; render(); },
    collTap: function (u) { if (UI.coll.mode) { if (UI.coll.sel[u]) delete UI.coll.sel[u]; else UI.coll.sel[u] = 1; render(); } else cardDetail(u); },
    collSelPage: function () { const list = collFiltered(); const per = 24; const used = usedSet(); list.slice(UI.coll.page * per, UI.coll.page * per + per).forEach(function (x) { if (!used[x.c.u]) UI.coll.sel[x.c.u] = 1; }); render(); },
    collSelNone: function () { UI.coll.sel = {}; render(); },
    collSell: function () {
      const us = Object.keys(UI.coll.sel).map(Number).filter(function (u) { return cardByU(u); });
      if (!us.length) return;
      if (!confirmBox('Predať ' + us.length + ' kariet?')) return;
      const sum = sellCards(us); UI.coll.sel = {}; fixLineup(); persist(); toast('Predané za ' + fc(sum) + ' coinov'); render();
    },
    sellFodder: function () {
      const used = usedSet();
      const us = S.cards.filter(function (c) { return c.o <= 64 && !RAR[c.r].sp && !used[c.u]; }).map(function (c) { return c.u; });
      if (!us.length) { toast('Žiadne nepoužité bronzové karty.', 1); return; }
      if (!confirmBox('Predať ' + us.length + ' nepoužitých bronzových kariet?')) return;
      const sum = sellCards(us); persist(); toast('Predané za ' + fc(sum) + ' coinov'); render();
    },
    sellOne: function (u) {
      const c = cardByU(u); if (!c) return;
      if (!confirmBox('Predať túto kartu za ' + fc(sellValue(c)) + ' coinov?')) return;
      sellCards([u]); fixLineup(); UI.modal = null; persist(); toast('Karta predaná.'); render();
    },
    toLineup: function (u) { toLineup(u); },
    collPage: function (d) { UI.coll.page = Math.max(0, UI.coll.page + d); render(); },
    club: function (k, v) { S.club[k] = v; if (k === 'name') S.club.name = String(v).trim().slice(0, 24) || 'Môj klub FC'; persist(); render(); },
    reset: function () { if (!confirmBox('Naozaj chceš zmazať celý Ultimate Team a začať odznova?')) return; newGame(); UI.sub.team = 'lineup'; toast('Nová hra začatá.'); render(); },
    band: function (b) { UI.promoBand = b; render(); },
    buyPack: function (id, cur) {
      const d = PACKBY[id]; if (!d) return;
      const c = packCost(d, cur);
      if (S.pick) { toast('Najprv dokonči rozpracovaný výber.', 1); return; }
      if (cur === 'p') { if (S.pts < c) { toast('Nemáš dosť bodov.', 1); return; } S.pts -= c; }
      else if (!spendCoins(c)) { toast('Nemáš dosť coinov.', 1); return; }
      startOpen(d);
    },
    buyCur: function (t, i) {
      const x = (t === 'c' ? COIN_PACKS : PTS_PACKS)[i]; if (!x) return;
      if (!confirmBox('Testovací režim: bez platby sa pripíše ' + fc(x[0]) + (t === 'c' ? ' coinov' : ' bodov') + '. Pokračovať?')) return;
      if (t === 'c') addCoins(x[0]); else S.pts += x[0];
      persist(); toast('Pripísané: ' + fc(x[0]) + (t === 'c' ? ' coinov' : ' bodov')); render();
    },
    resumePick: function () {
      if (!S.pick) return;
      const d = PACKBY[S.pick.id]; if (!d) { S.pick = null; return; }
      UI.po = { def: d, cards: S.pick.cards, stage: 'choose', i: 0, pick: true, sel: -1, sell: {} }; renderPO();
    },
    openInbox: function (i) {
      const x = S.inbox[i]; if (!x) return;
      if (S.pick) { toast('Najprv dokonči rozpracovaný výber.', 1); return; }
      const d = PACKBY[x.id]; S.inbox.splice(i, 1);
      if (!d) { persist(); render(); return; }
      startOpen(d);
    },
    openAll: function () {
      if (S.pick) { toast('Najprv dokonči rozpracovaný výber.', 1); return; }
      let n = 0, sum = 0, best = null;
      const keep = [];
      S.inbox.forEach(function (x) {
        const d = PACKBY[x.id];
        if (!d || d.pick) { keep.push(x); return; }
        const cards = openPackDef(d).map(addCard);
        S.st.packs++; objAdd('open', 1); n++;
        cards.forEach(function (c) { if (!best || c.o > best.o) best = c; });
      });
      S.inbox = keep; persist();
      toast('Otvorených ' + n + ' balíčkov' + (best ? ', najlepšia karta: ' + DB.byId[best.p].name + ' ' + best.o : '') + '. Karty sú v klube.'); render();
    },
    poGo: function () { poGo(); },
    poSkip: function () { const po = UI.po; if (!po) return; po.stage = po.pick ? 'choose' : 'sum'; renderPO(); },
    poNext: function () { const po = UI.po; if (!po) return; po.i++; if (po.i >= po.cards.length) po.stage = 'sum'; renderPO(); },
    poSum: function () { const po = UI.po; if (!po) return; po.stage = 'sum'; renderPO(); },
    poSel: function (i) { const po = UI.po; if (!po) return; po.sel = i; renderPO(); },
    poTake: function () {
      const po = UI.po; if (!po || po.sel < 0 || !S.pick) return;
      const c = addCard(po.cards[po.sel]);
      S.pick = null; po.cards = [c]; po.stage = 'sum'; persist(); renderPO();
    },
    poToggle: function (u) { const po = UI.po; if (!po) return; if (po.sell[u]) delete po.sell[u]; else po.sell[u] = 1; renderPO(); },
    poSell: function () {
      const po = UI.po; if (!po) return;
      const us = Object.keys(po.sell).map(Number); if (!us.length) return;
      const sum = sellCards(us); po.cards = po.cards.filter(function (c) { return !po.sell[c.u]; }); po.sell = {};
      fixLineup(); persist(); toast('Predané za ' + fc(sum) + ' coinov');
      if (!po.cards.length) { UI.po = null; UI.modal = null; render(); } else renderPO();
    },
    poDone: function () { UI.po = null; UI.modal = null; fixLineup(); persist(); render(); },
    mkDetail: function (i) { mkDetail(i); },
    mkBuy: function (i) {
      const x = (UI.mkRes || [])[i]; if (!x) return;
      const c = buyListing(x.c, x.price);
      if (!c) { toast('Nemáš dosť coinov.', 1); return; }
      persist(); UI.modal = null; toast('Kúpené: ' + DB.byId[x.c.p].name + ' (' + x.c.o + ')'); render();
    },
    mkPage: function (d) { UI.mk.page = Math.max(0, UI.mk.page + d); render(); },
    sbcOpen: function (id) { UI.sbc = { id: id, sel: [], incl: false, q: '' }; renderSbc(); },
    sbcAdd: function () { UI.sbc.view = 'pick'; renderSbcPick(); },
    sbcBack: function () { UI.sbc.view = ''; renderSbc(); },
    sbcQ: function (v) { UI.sbc.q = v; renderSbcPick(); const el = document.querySelector('#u9-modal input'); if (el) { el.focus(); const l = el.value.length; try { el.setSelectionRange(l, l); } catch (e) { } } },
    sbcPick: function (u) { const d = sbcDef(); if (UI.sbc.sel.length >= d.k) { toast('Už máš ' + d.k + ' hráčov.', 1); return; } UI.sbc.sel.push(u); if (UI.sbc.sel.length >= d.k) { UI.sbc.view = ''; renderSbc(); } else renderSbcPick(); },
    sbcRm: function (u) { UI.sbc.sel = UI.sbc.sel.filter(function (x) { return x !== u; }); renderSbc(); },
    sbcClear: function () { UI.sbc.sel = []; renderSbc(); },
    sbcIncl: function (v) { UI.sbc.incl = !!v; renderSbc(); },
    sbcAuto: function () {
      const d = sbcDef();
      const res = sbcAuto(d, sbcAvail().concat(UI.sbc.sel.map(cardByU).filter(Boolean)));
      if (!res) { toast('Automaticky sa nepodarilo nájsť riešenie. Skús zahrnúť hráčov zo zostavy alebo kúp ďalších.', 1); return; }
      UI.sbc.sel = res.map(function (c) { return c.u; }); renderSbc();
    },
    sbcSubmit: function () {
      const d = sbcDef(); const cards = sbcCards();
      const ev = sbcEval(d, cards);
      if (!ev.ok) { toast('Požiadavky nie sú splnené.', 1); return; }
      if (cards.some(function (c) { return c.o >= 84; }) && !confirmBox('V tíme máš kartu 84+. Naozaj odovzdať?')) return;
      removeCards(cards.map(function (c) { return c.u; }));
      sbcDone(d); S.st.sbc++; objAdd('sbc', 1);
      const txt = giveReward(d.rw);
      fixLineup(); persist(); UI.sbc = null; UI.modal = null;
      setModal('<h3>SBC splnené!</h3><div>' + esc(d.n) + '</div><div class="price" style="margin:8px 0">Získal si: ' + esc(txt) + '</div><div class="dim">Balíčky nájdeš v Obchode → Moje balíčky.</div><div class="row" style="justify-content:center;margin-top:10px"><button class="pr" onclick="FM9a(\'closeModal\')">OK</button></div>');
      render();
    },
    claim: function (id) { const t = claimObj(id); if (t) { persist(); toast('Získané: ' + t); render(); } },
    divPlay: function () {
      if (!lineupOk()) { toast('Najprv si zostav 11 hráčov.', 1); return; }
      matchPreview('div', divOpp());
    },
    frPlay: function (k) {
      if (!lineupOk()) { toast('Najprv si zostav 11 hráčov.', 1); return; }
      const o = friendOpp(k); matchPreview('fr', o.opp, { f: o.f });
    },
    matchGo: function (m) { matchGo(m); },
    matchClose: function () { matchClose(); },
    matchNext: function () {
      const L = UI.live; const kind = L ? L.kind : '';
      matchClose();
      if (kind === 'div') ACT.divPlay();
      else if (kind === 'dr') { if (S.draft && S.draft.stage === 'over') ACT.drClaim(); else if (S.draft && S.draft.opp) matchPreview('dr', S.draft.opp); }
    },
    drStart: function (c) {
      const e = draftStart(c === 'p');
      if (e) { toast(e, 1); return; }
      persist(); render();
    },
    drForm: function (f) { draftChoose(f); persist(); render(); },
    drPick: function (i) { draftPick(i); persist(); render(); },
    drPlay: function () { if (S.draft && S.draft.opp) matchPreview('dr', S.draft.opp); },
    drClaim: function () {
      const t = draftClaim(); persist();
      setModal('<h3>Draft dokončený</h3><div class="price">' + esc(t) + '</div><div class="dim">Balíčky nájdeš v Obchode → Moje balíčky.</div><div class="row" style="justify-content:center;margin-top:10px"><button class="pr" onclick="FM9a(\'closeModal\')">OK</button></div>'); render();
    }
  };
  window.FM9a = function (n, a, b, c) {
    const f = ACT[n];
    if (!f) return;
    try { f(a, b, c); } catch (e) { console.error('FM9a ' + n, e); try { toast('Chyba: ' + e.message, 1); } catch (x) { } }
  };

  // ------------------------------------------------------------------
  //  VSTUP DO MÓDU
  // ------------------------------------------------------------------
  let modeChosen = false;
  function openUT() {
    ensureRoot();
    if (!DB.ready) { try { initDB(); } catch (e) { console.error(e); } }
    if (!S) { S = loadState(); if (!S) newGame(); }
    fixLineup(); persist();
    if (!UI.po && S.pick) { /* rozpracovaný výber sa dá obnoviť v obchode */ }
    const r = g('u9-root'); r.style.display = 'block';
    document.body.style.overflow = 'hidden';
    render();
  }
  function closeUT(toMenu) {
    const r = g('u9-root'); if (r) r.style.display = 'none';
    document.body.style.overflow = '';
    if (UI.live && UI.live.timer) clearInterval(UI.live.timer);
    UI.live = null; UI.modal = null; UI.po = null;
    persist();
    if (toMenu) showModeCard();
  }
  function careerRunning() { try { return typeof state !== 'undefined' && !!state; } catch (e) { return false; } }
  function showModeCard() {
    if (careerRunning()) return;
    const setup = g('setup'), card = g('u9-mode');
    if (setup) setup.classList.add('hidden');
    if (card) card.classList.remove('hidden');
    modeChosen = false;
  }
  function installMode() {
    const setup = g('setup');
    if (!setup || g('u9-mode')) return;
    injectStyle();
    const sec = document.createElement('section');
    sec.id = 'u9-mode'; sec.className = 'card hidden';
    sec.innerHTML = '<h2>Vyber režim</h2><button type="button" style="background:#40d98a;color:#082516" onclick="FM9.mode(\'career\')">⚽ Kariéra</button><button type="button" style="background:#ffd23f;color:#2b1f00" onclick="FM9.mode(\'ut\')">🃏 Ultimate Team</button><div class="muted" style="margin-top:6px;font-size:12px">Ultimate Team má samostatné uloženie, oddelené od kariéry.</div>';
    setup.parentNode.insertBefore(sec, setup);
  }
  function bootTick() {
    installMode();
    const setup = g('setup'), card = g('u9-mode');
    if (!setup || !card) return;
    const setupVisible = !setup.classList.contains('hidden');
    if (setupVisible && !modeChosen && !careerRunning()) { setup.classList.add('hidden'); card.classList.remove('hidden'); }
    if (setupVisible && modeChosen) card.classList.add('hidden');
    if (!setupVisible && modeChosen && careerRunning()) modeChosen = false;
    if (careerRunning()) card.classList.add('hidden');
  }

  window.FM9 = {
    loaded: true,
    ingest: function (rows) { ROWS = rows; },
    mode: function (m) {
      const setup = g('setup'), card = g('u9-mode');
      if (m === 'career') { modeChosen = true; if (card) card.classList.add('hidden'); if (setup) setup.classList.remove('hidden'); }
      else { if (card) card.classList.add('hidden'); modeChosen = false; openUT(); }
    },
    open: openUT, close: closeUT,
    dbg: { sbcEval: sbcEval, sbcAutoFn: sbcAuto, teamRating: teamRating, chemCalc: chemCalc, DB: DB, get S() { return S; }, UI: UI, PACKS: PACKS, SBCS: SBCS, cardPrice: cardPrice, ev: function (id) { computeCosts(); return PACKBY[id]; } }
  };
  setInterval(bootTick, 200);
})();
