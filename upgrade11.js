/* upgrade10.js – ULTIMATE TEAM (Update 10, samostatný mód, oddelený od kariéry) */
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
  // ------------------------------------------------------------------
  //  SKUTOČNÉ NÁRODNOSTI (hviezdy) + odhad podľa mena
  // ------------------------------------------------------------------
  const NATTAB_SRC = {
    ENG: 'Harry Kane|Jude Bellingham|Bukayo Saka|Phil Foden|Declan Rice|Cole Palmer|Trent Alexander-Arnold|Jordan Pickford|John Stones|Kyle Walker|Marcus Rashford|Jack Grealish|Reece James|Marc Guehi|Ollie Watkins|Anthony Gordon|Eberechi Eze|Morgan Rogers|Kobbie Mainoo|Conor Gallagher|Ben White|Luke Shaw|Harry Maguire|Jordan Henderson|Mason Mount|James Maddison|Jarrod Bowen|Dominic Solanke|Ivan Toney|Callum Wilson|Jack Wilshere|Adam Wharton|Curtis Jones|Noni Madueke|Levi Colwill|Ezri Konsa|Dean Henderson|Aaron Ramsdale|Nick Pope|James Ward-Prowse|Kalvin Phillips|Tyrone Mings|Lewis Dunk|Joe Gomez|Fikayo Tomori|Aaron Wan-Bissaka|Cole Palmer|Angel Gomes|Rico Lewis|Ethan Nwaneri|Myles Lewis-Skelly|Tino Livramento|Elliot Anderson|Morgan Gibbs-White|Callum Hudson-Odoi|Jacob Murphy|Dwight McNeil|Jack Harrison|Michael Keane|Tom Davies|Dominic Calvert-Lewin|Eddie Nketiah|Danny Welbeck|Jadon Sancho|Chris Wood|Emile Smith Rowe|Harvey Barnes|Max Aarons|Lewis Cook|Harvey Elliott|Conor Coady|Ben Chilwell|Kieran Trippier|Jamie Vardy|Raheem Sterling|Ross Barkley|Jack Butland|Aaron Cresswell',
    ESP: 'Lamine Yamal|Pedri|Gavi|Rodri|Dani Olmo|Fabian Ruiz|Mikel Merino|Alvaro Morata|Marc Cucurella|Dani Carvajal|Aymeric Laporte|Robin Le Normand|Unai Simon|David Raya|Kepa|Ferran Torres|Mikel Oyarzabal|Nico Williams|Alex Baena|Mikel Oyarzabal|Martin Zubimendi|Pau Cubarsi|Pau Torres|Dani Vivian|Alejandro Grimaldo|Marcos Llorente|Koke|Alvaro Fernandez|Isco|Sergio Busquets|Jordi Alba|Cesar Azpilicueta|Brais Mendez|Jesus Navas|Iago Aspas|Joselu|Ayoze Perez|Yeremy Pino|Ansu Fati|Fermin Lopez|Ferran Torres|Dean Huijsen|Pedro Porro|Dani Ceballos|Alex Remiro|Joan Garcia|Arnau Tenas|Ander Barrenetxea|Mikel Oyarzabal|Aritz Elustondo|Dani Parejo|Nacho|Carlos Soler|Fran Garcia|Ivan Fresneda|Oihan Sancet|Inigo Martinez|Unai Gomez|Nico Williams|Pablo Barrios',
    FRA: 'Kylian Mbappe|Ousmane Dembele|Antoine Griezmann|Aurelien Tchouameni|Eduardo Camavinga|William Saliba|Theo Hernandez|Ibrahima Konate|Dayot Upamecano|Mike Maignan|Randal Kolo Muani|Marcus Thuram|Olivier Giroud|Adrien Rabiot|N\'Golo Kante|Raphael Varane|Ferland Mendy|Jules Kounde|Bradley Barcola|Desire Doue|Warren Zaire-Emery|Michael Olise|Rayan Cherki|Christopher Nkunku|Kingsley Coman|Lucas Hernandez|Benjamin Pavard|Jonathan Clauss|Mattéo Guendouzi|Matteo Guendouzi|Alphonse Areola|Brice Samba|Lucas Chevalier|Jean-Philippe Mateta|Hugo Ekitike|Alexandre Lacazette|Maxence Lacroix|Castello Lukeba|Khephren Thuram|Manu Kone|Youssouf Fofana|Jean-Clair Todibo|Warmed Omari|Pierre Kalulu|Lucas Digne|Boubacar Kamara|Moussa Diaby|Matthis Abline|Mathys Tel|Mathys Tel|Loic Bade|Maxime Esteve|Benoit Badiashile|Wesley Fofana|Ibrahima Mbaye|Adrien Truffert',
    GER: 'Florian Wirtz|Jamal Musiala|Kai Havertz|Joshua Kimmich|Leroy Sane|Antonio Rudiger|Niklas Sule|Manuel Neuer|Marc-Andre ter Stegen|Ilkay Gundogan|Leon Goretzka|Serge Gnabry|Thomas Muller|Nico Schlotterbeck|Jonathan Tah|Maximilian Mittelstadt|Pascal Gross|Robert Andrich|Deniz Undav|Niclas Fullkrug|Nick Woltemade|Tim Kleindienst|Waldemar Anton|Angelo Stiller|Alexander Pavlovic|Aleksandar Pavlovic|Felix Nmecha|Karim Adeyemi|David Raum|Benjamin Henrichs|Yann Sommer|Alexander Nubel|Oliver Baumann|Robin Koch',
    ITA: 'Gianluigi Donnarumma|Nicolo Barella|Federico Chiesa|Alessandro Bastoni|Federico Dimarco|Gianluca Mancini|Sandro Tonali|Lorenzo Pellegrini|Giovanni Di Lorenzo|Alessandro Buongiorno|Riccardo Calafiori|Mateo Retegui|Giacomo Raspadori|Davide Frattesi|Manuel Locatelli|Jorginho|Federico Gatti|Michele Di Gregorio|Guglielmo Vicario|Wilfried Gnonto|Moise Kean|Ciro Immobile|Domenico Berardi|Lorenzo Insigne|Bryan Cristante|Matteo Politano|Andrea Cambiaso|Destiny Udogie|Alex Meret|Marco Verratti|Gianluigi Buffon|Giorgio Chiellini|Leonardo Bonucci|Leonardo Spinazzola|Nicolo Fagioli|Samuele Ricci|Matteo Gabbia|Fabio Miretti|Nicolo Rovella|Pietro Pellegri|Francesco Acerbi|Gianluca Scamacca|Alessio Romagnoli|Mattia Zaccagni',
    POR: 'Cristiano Ronaldo|Bruno Fernandes|Bernardo Silva|Ruben Dias|Joao Cancelo|Diogo Jota|Rafael Leao|Vitinha|Joao Neves|Goncalo Ramos|Nuno Mendes|Diogo Costa|Pedro Neto|Francisco Conceicao|Joao Felix|Nelson Semedo|Matheus Nunes|Ruben Neves|Antonio Silva|Pepe|Renato Sanches|Otavio|Nuno Tavares|Goncalo Inacio|Trincao|Rafa Silva|Palhinha|Joao Palhinha|Vitor Ferreira|Jose Sa|Rui Patricio|Diogo Dalot|Pote|Pedro Goncalves|Geovany Quenda|Fabio Silva|Ricardo Horta|Andre Silva|Samuel Costa|Matheus Nunes',
    NED: 'Virgil van Dijk|Frenkie de Jong|Cody Gakpo|Xavi Simons|Denzel Dumfries|Nathan Ake|Matthijs de Ligt|Memphis Depay|Tijjani Reijnders|Jerdy Schouten|Ryan Gravenberch|Jurrien Timber|Micky van de Ven|Bart Verbruggen|Brian Brobbey|Donyell Malen|Teun Koopmeiners|Joey Veerman|Stefan de Vrij|Daley Blind|Steven Bergwijn|Wout Weghorst|Lutsharel Geertruida|Jeremie Frimpong|Justin Kluivert|Quinten Timber|Mats Wieffer|Jorrel Hato|Noa Lang|Sven Botman|Georginio Wijnaldum|Ian Maatsen|Crysencio Summerville|Joshua Zirkzee|Tyrell Malacia|Kenneth Taylor|Pervis Estupinan',
    BEL: 'Kevin De Bruyne|Romelu Lukaku|Jeremy Doku|Leandro Trossard|Thibaut Courtois|Youri Tielemans|Amadou Onana|Charles De Ketelaere|Lois Openda|Dodi Lukebakio|Arthur Theate|Timothy Castagne|Zeno Debast|Koni De Winter|Hans Vanaken|Axel Witsel|Yannick Carrasco|Michy Batshuayi|Jan Vertonghen|Toby Alderweireld|Wout Faes|Maxim De Cuyper|Matz Sels|Orel Mangala|Alexis Saelemaekers',
    BRA: 'Vinicius Junior|Vinicius Jr|Vini Jr|Neymar|Raphinha|Rodrygo|Endrick|Marquinhos|Alisson|Ederson|Casemiro|Bruno Guimaraes|Lucas Paqueta|Gabriel Jesus|Gabriel Martinelli|Gabriel Magalhaes|Eder Militao|Richarlison|Antony|Savinho|Matheus Cunha|Joao Pedro|Danilo|Fabinho|Gleison Bremer|Yan Couto|Wendell|Douglas Luiz|Joelinton|Roger Ibanez|Beraldo|Carlos Augusto|Luiz Henrique|Estevao|Vitor Roque|Pedro|Gerson|Arthur|Andreas Pereira|Emerson Royal|Gabriel Barbosa|Gabigol|Rafinha|Wesley|Fabricio Bruno|Murilo|Lucas Beraldo|Evanilson|Igor Jesus|Matheus Pereira|Cleiton|Bento|Gabriel Sara|Lucas Moura|Dudu|Hulk|Willian|Philippe Coutinho|Gabriel Veron|Kaio Jorge|Ederson Moraes|Paulinho|Rony|Raphael Veiga|Everton Cebolinha|Arrascaeta|Joao Gomes|Vitinho|Reinier|Reinildo|Fred|Alex Sandro|Lucas Veríssimo',
    ARG: 'Lionel Messi|Lautaro Martinez|Julian Alvarez|Enzo Fernandez|Alexis Mac Allister|Emiliano Martinez|Rodrigo De Paul|Cristian Romero|Nicolas Otamendi|Lisandro Martinez|Nahuel Molina|Nicolas Tagliafico|Giovani Lo Celso|Leandro Paredes|Paulo Dybala|Angel Di Maria|Alejandro Garnacho|Thiago Almada|Valentin Carboni|Franco Mastantuono|Nico Paz|Exequiel Palacios|Gonzalo Montiel|Marcos Acuna|Giuliano Simeone|Facundo Medina|Matias Soule|Valentin Barco|Facundo Buonanotte|Lucas Ocampos|Nicolas Gonzalez|Joaquin Correa|Giovanni Simeone|Guido Rodriguez|German Pezzella|Juan Foyth|Emiliano Buendia|Luis Palma|Jose Manuel Lopez|Franco Armani|Gerónimo Rulli|Geronimo Rulli|Walter Benitez|Juan Musso|Paulo Gazzaniga|Thiago Almada|Ezequiel Barco',
    URU: 'Federico Valverde|Darwin Nunez|Ronald Araujo|Jose Maria Gimenez|Rodrigo Bentancur|Manuel Ugarte|Luis Suarez|Edinson Cavani|Sebastian Coates|Mathias Olivera|Nicolas De La Cruz|Facundo Pellistri|Maximiliano Araujo|Agustin Canobbio|Santiago Mele|Sergio Rochet|Nahitan Nandez|Matias Vecino|Lucas Torreira|Giorgian De Arrascaeta|Brian Rodriguez|Facundo Torres|Mathias Olivera',
    COL: 'Luis Diaz|James Rodriguez|Jhon Duran|Jhon Arias|Davinson Sanchez|Richard Rios|Jefferson Lerma|Daniel Munoz|Yerry Mina|Rafael Santos Borre|Radamel Falcao|Juan Cuadrado|David Ospina|Camilo Vargas|Luis Sinisterra|Jorge Carrascal|Kevin Castano|Jhon Cordoba|Jaminton Campaz|Juan Fernando Quintero|Mateus Uribe|Johan Mojica',
    CRO: 'Luka Modric|Josko Gvardiol|Mateo Kovacic|Marcelo Brozovic|Ivan Perisic|Andrej Kramaric|Ivan Rakitic|Dominik Livakovic|Lovro Majer|Mario Pasalic|Nikola Vlasic|Josip Stanisic|Josip Sutalo|Borna Sosa|Marko Livaja|Ante Budimir|Petar Sucic|Luka Sucic|Martin Baturina|Nikola Moro|Ivica Ivusic|Bruno Petkovic|Mislav Orsic|Luka Ivanusec|Josip Juranovic|Ante Rebic|Domagoj Vida|Duje Caleta-Car|Mario Mandzukic|Marin Pongracic|Lovre Kalinic|Dejan Lovren',
    SRB: 'Dusan Vlahovic|Aleksandar Mitrovic|Sergej Milinkovic-Savic|Dusan Tadic|Filip Kostic|Strahinja Pavlovic|Nemanja Matic|Luka Jovic|Andrija Zivkovic|Nikola Milenkovic|Predrag Rajkovic|Vanja Milinkovic-Savic|Srdjan Babic|Sasa Lukic|Mijat Gacinovic|Nemanja Gudelj|Filip Mladenovic|Nemanja Maksimovic|Veljko Birmancevic|Ivan Ilic|Lazar Samardzic|Strahinja Eraković|Uros Racic|Mihailo Ivanovic|Nemanja Radonjic|Aleksa Terzic|Dejan Stankovic',
    POL: 'Robert Lewandowski|Wojciech Szczesny|Piotr Zielinski|Jakub Kiwior|Sebastian Szymanski|Nicola Zalewski|Matty Cash|Jan Bednarek|Arkadiusz Milik|Krzysztof Piatek|Przemyslaw Frankowski|Bartosz Bereszynski|Kamil Grabara|Lukasz Skorupski|Jakub Moder|Karol Swiderski|Adam Buksa|Jakub Kaminski|Bartosz Slisz|Tomasz Kedziora|Jan Tomasz Kozlowski|Bartlomiej Dragowski|Mateusz Klich|Jakub Piotrowski|Michal Skoras',
    DEN: 'Christian Eriksen|Rasmus Hojlund|Pierre-Emile Hojbjerg|Kasper Schmeichel|Andreas Christensen|Joakim Maehle|Thomas Delaney|Mikkel Damsgaard|Joachim Andersen|Jannik Vestergaard|Yussuf Poulsen|Jesper Lindstrom|Kasper Dolberg|Martin Braithwaite|Simon Kjaer|Victor Kristiansen|Morten Hjulmand|Alexander Bah|Gustav Isaksen|Patrick Dorgu|Rasmus Kristensen|Mathias Jensen|Andreas Skov Olsen|Jonas Wind|Albert Gronbaek|Anders Dreyer',
    SWE: 'Alexander Isak|Viktor Gyokeres|Dejan Kulusevski|Emil Forsberg|Victor Lindelof|Alexander Bernhardsson|Anthony Elanga|Jesper Karlsson|Robin Olsen|Robin Quaison|Emil Krafth|Ludwig Augustinsson|Mattias Svanberg|Hugo Larsson|Yasin Ayari|Isak Hien|Gabriel Gudmundsson|Alexander Nilsson|Zlatan Ibrahimovic|Hjalmar Ekdal|Marcus Danielson|Jens Cajuste|Samuel Gustafson|Benjamin Nygren|Viktor Claesson|Jordan Larsson|Anthony Elanga|Emil Holm|Pontus Almqvist|Williot Swedberg',
    NOR: 'Erling Haaland|Martin Odegaard|Alexander Sorloth|Leo Ostigard|Oscar Bobb|Antonio Nusa|Julian Ryerson|Kristoffer Ajer|Sander Berge|Ørjan Nyland|Orjan Nyland|Mohamed Elyounoussi|Fredrik Aursnes|Patrick Berg|Mats Moller Daehli|Stefan Strandberg|Marcus Pedersen|Morten Thorsby|Joshua King|David Moller Wolfe|Andreas Hanche-Olsen|Jorgen Strand Larsen|Jorgen Larsen|Sander Tangvik|Egil Selvik|Rune Almenning Jarstein',
    SUI: 'Granit Xhaka|Manuel Akanji|Yann Sommer|Breel Embolo|Xherdan Shaqiri|Remo Freuler|Fabian Schar|Ricardo Rodriguez|Denis Zakaria|Dan Ndoye|Zeki Amdouni|Silvan Widmer|Nico Elvedi|Gregor Kobel|Michel Aebischer|Ruben Vargas|Noah Okafor|Cedric Itten|Kevin Mbabu|Djibril Sow|Eray Comert|Johan Manzambi|Joel Monteiro|Yvon Mvogo|Haris Seferovic',
    AUT: 'David Alaba|Marcel Sabitzer|Konrad Laimer|Christoph Baumgartner|Marko Arnautovic|Kevin Danso|Stefan Posch|Philipp Lienhart|Nicolas Seiwald|Patrick Wimmer|Maximilian Wober|Gernot Trauner|Alexander Prass|Florian Grillitsch|Xaver Schlager|Michael Gregoritsch|Phillipp Mwene|Patrick Pentz|Heinz Lindner|Romano Schmid|Matthias Seidl|Andreas Weimann|Junior Adamu|Flavius Daniliuc|Alessandro Schopf|Stefan Lainer|Fabian Marko|Mathias Gschwandtner|Michael Svoboda',
    MAR: 'Achraf Hakimi|Hakim Ziyech|Sofyan Amrabat|Yassine Bounou|Bono|Noussair Mazraoui|Nayef Aguerd|Azzedine Ounahi|Youssef En-Nesyri|Brahim Diaz|Abde Ezzalzouli|Ez Abde|Amine Adli|Romain Saiss|Ilias Chair|Selim Amallah|Eliesse Ben Seghir|Chadi Riad|Munir El Kajoui|Ayoub El Kaabi|Bilal El Khannouss|Neil El Aynaoui|Adam Masina|Yahia Attiyat Allah|Walid Cheddira|Azzedine Ounahi|Ismael Saibari|Oussama Targhalline|Tarik Tissoudali|Anass Zaroury',
    SEN: 'Sadio Mane|Kalidou Koulibaly|Edouard Mendy|Ismaila Sarr|Idrissa Gueye|Nicolas Jackson|Pape Matar Sarr|Habib Diallo|Iliman Ndiaye|Pape Gueye|Abdou Diallo|Krepin Diatta|Boulaye Dia|Lamine Camara|Cheikhou Kouyate|Famara Diedhiou|Moussa Niakhate|Moussa Ndiaye|Pathe Ciss|Ismail Jakobs|Nampalys Mendy|Bamba Dieng|Abdoulaye Seck|Mamadou Sarr|Sadio Mane|Cheikh Ahmadou Bamba Dieng|Youssouph Badji|Formose Mendy',
    NGA: 'Victor Osimhen|Ademola Lookman|Wilfred Ndidi|Alex Iwobi|Samuel Chukwueze|Calvin Bassey|Kelechi Iheanacho|Moses Simon|Victor Boniface|Taiwo Awoniyi|Ola Aina|William Troost-Ekong|Joe Aribo|Frank Onyeka|Terem Moffi|Ryan Alebiosu|Semi Ajayi|Chidozie Awaziem|Francis Uzoho|Raphael Onyedika|Fisayo Dele-Bashiru|Paul Onuachu|Cyriel Dessers|Akor Adams|Tolu Arokodare|Bright Osayi-Samuel|Zaidu Sanusi|Ogochukwu Frank Onyeka|Wilfried Ndidi|Emmanuel Dennis|Henry Onyekuru',
    CIV: 'Franck Kessie|Sebastien Haller|Nicolas Pepe|Wilfried Zaha|Simon Adingra|Seko Fofana|Odilon Kossounou|Evan Ndicka|Serge Aurier|Eric Bailly|Ibrahim Sangare|Max Gradel|Jeremie Boga|Amad Diallo|Christian Kouame|Oumar Diakite|Willy Boly|Ghislain Konan|Hamed Traore|Yahia Fofana|Emmanuel Agbadou|Karim Konate|Guela Doue|Jean-Philippe Gbamin|Wilfried Singo|Ousmane Diomande|Ange-Yoan Bonny|Yan Diomande|Bazoumana Toure',
    GHA: 'Thomas Partey|Mohammed Kudus|Inaki Williams|Jordan Ayew|Andre Ayew|Tariq Lamptey|Mohammed Salisu|Antoine Semenyo|Abdul Rahman Baba|Daniel Amartey|Alexander Djiku|Jonas Adjetey|Kamaldeen Sulemana|Osman Bukari|Joseph Paintsil|Gideon Mensah|Lawrence Ati-Zigi|Ernest Nuamah|Fatawu Issahaku|Jerry Afriyie',
    JPN: 'Takefusa Kubo|Kaoru Mitoma|Wataru Endo|Takehiro Tomiyasu|Daichi Kamada|Ritsu Doan|Junya Ito|Ayase Ueda|Daizen Maeda|Takumi Minamino|Hiroki Ito|Ao Tanaka|Kou Itakura|Zion Suzuki|Yukinari Sugawara|Reo Hatate|Kyogo Furuhashi|Yuki Soma|Keito Nakamura|Joel Chima Fujita|Koki Machida|Shogo Taniguchi|Hidemasa Morita|Yuito Suzuki|Takuma Asano|Maya Yoshida|Takuhiro Nakai|Junnosuke Suzuki|Hayao Kawabe|Shuto Machino|Mao Hosoya|Kento Hashimoto',
    KOR: 'Son Heung-min|Kim Min-jae|Lee Kang-in|Hwang Hee-chan|Hwang In-beom|Cho Gue-sung|Lee Jae-sung|Jens Castrop|Oh Hyeon-gyu|Paik Seung-ho|Seol Young-woo|Kim Seung-gyu|Jo Hyeon-woo|Yang Hyun-jun|Kim Jin-su|Lee Tae-seok',
    USA: 'Christian Pulisic|Weston McKennie|Tyler Adams|Giovanni Reyna|Sergino Dest|Antonee Robinson|Matt Turner|Timothy Weah|Folarin Balogun|Ricardo Pepi|Yunus Musah|Josh Sargent|Malik Tillman|Brenden Aaronson|Johnny Cardoso|Chris Richards|Tim Ream|Joe Scally|Haji Wright|Cameron Carter-Vickers|Mark McKenzie|Alex Freeman|Diego Luna|Gio Reyna|Sebastian Berhalter|Zack Steffen|Ethan Horvath|Matt Freese|Patrick Agyemang|Auston Trusty|Miles Robinson|Jedi Robinson|Luca de la Torre|Jordan Pefok',
    MEX: 'Hirving Lozano|Santiago Gimenez|Edson Alvarez|Raul Jimenez|Guillermo Ochoa|Cesar Montes|Johan Vasquez|Jesus Gallardo|Luis Chavez|Orbelin Pineda|Henry Martin|Roberto Alvarado|Alexis Vega|Julian Araujo|Jorge Sanchez|Carlos Rodriguez|Luis Romo|Uriel Antuna|Jesus Corona|Erick Sanchez|Marcelo Flores|Diego Lainez|Rodolfo Pizarro|Jose Juan Macias|Cesar Huerta|Gilberto Mora|Obed Vargas|Alan Pulido',
    CZE: 'Patrik Schick|Tomas Soucek|Vladimir Coufal|Adam Hlozek|Antonin Barak|Vaclav Cerny|Ladislav Krejci|Tomas Chory|Jan Kuchta|Matej Kovar|Pavel Vrba|Pavel Sulc|Lukas Provod|Alex Kral|Robin Hranac|Jindrich Stanek|David Doudera|Michal Sadilek|Mojmir Chytil|Tomas Holes|David Zima|Vladimir Darida|Petr Cech|Tomas Rosicky|Jakub Jankto|Matej Vydra|Jan Boril|Ondrej Kudela|Martin Doležal',
    SVK: 'Milan Skriniar|Stanislav Lobotka|Martin Dubravka|Ondrej Duda|David Hancko|Lukas Haraslin|Robert Bozenik|Peter Pekarik|Juraj Kucka|Dominik Greif|Denis Vavro|Tomas Suslov|Lubomir Satka|Ivan Schranz|Ondrej Kolar|Adam Obert|Matus Bero|Lukas Zima|Samuel Kopasek|Tomas Hubocan|Vladimir Weiss|Marek Hamsik|Robert Mak|Norbert Gyomber|Patrik Hrosovsky|David Strelec|Matus Kmet|Marek Rodak|Dávid Hancko',
    WAL: 'Gareth Bale|Aaron Ramsey|Daniel James|Brennan Johnson|Ethan Ampadu|Kieffer Moore|Neco Williams|Joe Allen|Harry Wilson|Connor Roberts|Wayne Hennessey|Ben Davies|Joe Rodon|Chris Mepham|Nathan Broadhead|David Brooks|Rubin Colwill|Tyler Roberts|Jordan James|Dylan Levitt|Sorba Thomas|Liam Cullen|Mark Harris',
    IRL: 'Evan Ferguson|Caoimhin Kelleher|Nathan Collins|Matt Doherty|Troy Parrott|Josh Cullen|Jason Knight|Chiedozie Ogbene|Dara O\'Shea|Seamus Coleman|Gavin Bazunu|Jayson Molumby|Robbie Brady|Adam Idah|Finn Azaz|Sinclair Armstrong|Will Smallbone|Liam Scales|Michael Obafemi|James McClean|Jeff Hendrick|Shane Duffy|Callum Robinson|Alan Browne|Andrew Omobamidele|Mikey Johnston|Festy Ebosele|Ryan Manning|Mark Travers|Cian Kelleher',
    SCO: 'Andrew Robertson|Scott McTominay|John McGinn|Kieran Tierney|Billy Gilmour|Lewis Ferguson|Che Adams|Lyndon Dykes|Angus Gunn|Ryan Christie|Aaron Hickey|Ben Gannon-Doak|Jack Hendry|Grant Hanley|Craig Gordon|Callum McGregor|Ryan Porteous|Kenny McLean|Stuart Armstrong|James Forrest|Nathan Patterson|Anthony Ralston|Liam Cooper|Scott McKenna|Ross Stewart|Lawrence Shankland|Tommy Conway|Findlay Curtis|John Souttar|Liam Kelly|Zander Clark|Jacob Brown|Greg Taylor|Ryan Jack|Lewis Morgan',
    UKR: 'Mykhailo Mudryk|Oleksandr Zinchenko|Artem Dovbyk|Andriy Lunin|Georgiy Sudakov|Viktor Tsygankov|Illia Zabarnyi|Roman Yaremchuk|Anatoliy Trubin|Mykola Matviyenko|Oleksandr Svatok|Ruslan Malinovskyi|Heorhii Sudakov|Taras Stepanenko|Vladyslav Vanat|Oleksii Hutsulyak|Yukhym Konoplia|Vitaliy Mykolenko|Volodymyr Brazhko|Andriy Yarmolenko|Serhiy Sydorchuk|Oleksandr Karavaev|Ihor Zubkov|Oleksandr Zubkov|Yehor Yarmoliuk|Mykola Shaparenko|Bohdan Mykhailichenko|Artem Bondarenko|Danylo Ignatenko',
    GRE: 'Kostas Tsimikas|Giorgos Masouras|Vangelis Pavlidis|Anastasios Bakasetas|Konstantinos Mavropanos|Dimitris Giannoulis|Panagiotis Retsos|Kostas Fortounis|Giannis Konstantelias|Dimitrios Pelkas|Christos Tzolis|Fotis Ioannidis|Sokratis Papastathopoulos|Odysseas Vlachodimos|Konstantinos Manolas|Kostas Manolas|Andreas Athanasiadis|Andreas Tzolis|Dimitris Kourbelis|Tasos Bakasetas|Vasilis Barkas|Panos Katsikas|Lazaros Rota|Alexandros Paschalakis',
    ALG: 'Riyad Mahrez|Ismael Bennacer|Aissa Mandi|Youcef Atal|Said Benrahma|Amine Gouiri|Ramy Bensebaini|Houssem Aouar|Rayan Ait-Nouri|Mohamed Amoura|Baghdad Bounedjah|Islam Slimani|Ramiz Zerrouki|Yacine Brahimi|Anthony Mandrea|Raïs M\'Bolhi|Rais M\'Bolhi|Adam Ounas|Farid Boulaya|Hicham Boudaoui|Nabil Bentaleb|Sofiane Feghouli|Andy Delort|Mehdi Zeffane|Mohamed El Amine Amoura|Badredine Bouanani|Ilan Kebbal|Haris Belkebla|Zinedine Machach|Yassine Benzia|Hakim Ouahab|Himad Abdelli|Fares Chaibi|Anis Hadj Moussa',
    CMR: 'Andre Onana|Vincent Aboubakar|Eric Maxim Choupo-Moting|Bryan Mbeumo|Andre-Frank Zambo Anguissa|Karl Toko Ekambi|Jean-Charles Castelletto|Nicolas Nkoulou|Collins Fai|Samuel Gouet|Olivier Ntcham|Georges-Kevin Nkoudou|Christian Bassogog|Martin Hongla|Nouhou Tolo|Frank Magri|Darlin Yongwa|Jerome Ngom Mbekeli|Bryan Mbeumo|Yvan Neyou|Jean Onana|Aurelien Chedjou|Pierre Kunde|Michael Ngadeu-Ngadjui|Ngadeu|Carlos Baleba|Brian Mbeumo',
    EGY: 'Mohamed Salah|Mostafa Mohamed|Omar Marmoush|Mohamed Elneny|Trezeguet|Mahmoud Hassan Trezeguet|Ahmed Hegazi|Ahmed Hegazy|Mohamed Abdelmonem|Emam Ashour|Mostafa Shobeir|Ahmed Fatouh|Mohamed Hany|Ramy Rabia|Zizo|Ibrahim Adel|Hamdi Fathi|Marwan Attia|Mahmoud Trezeguet|Mohamed Shehata|Hossam Hassan|Ahmed Sayed Zizo|Amr El Solia|Kahraba|Ahmed Hamdi|Ahmed Hassan Kouka',
    TUR: 'Hakan Calhanoglu|Arda Guler|Kenan Yildiz|Ferdi Kadioglu|Orkun Kokcu|Baris Alper Yilmaz|Cenk Tosun|Zeki Celik|Merih Demiral|Cagler Soyuncu|Mert Gunok|Altay Bayindir|Ugurcan Cakir|Irfan Can Kahveci|Mert Muldur|Abdulkerim Bardakci|Kerem Akturkoglu|Semih Kilicsoy|Salih Ozcan|Yusuf Yazici|Can Uzun|Ismail Yuksek|Mert Gunok|Ozan Kabak|Ahmed Kutucu|Enes Unal|Ridvan Yilmaz|Eren Elmali|Samet Akaydin|Yunus Akgun|Orkun Kokcu|Umut Bozok|Mehmet Zeki Celik|Okay Yokuslu|Cengiz Under|Burak Yilmaz|Emre Mor|Hakan Balta|Ozan Tufan',
    HUN: 'Dominik Szoboszlai|Willi Orban|Peter Gulacsi|Roland Sallai|Milos Kerkez|Attila Szalai|Barnabas Varga|Adam Nagy|Callum Styles|Zsolt Nagy|Denes Dibusz|Loic Nego|Bendeguz Bolla|Andras Schafer|Daniel Gazdag|Kevin Csoboth|Martin Adam|Adam Lang|Laszlo Kleinheisler|Nemanja Nikolic|Zsolt Kalmar|Krisztian Lisztes|Gergo Lovrencsics|Endre Botka|David Siger|Peter Szabo|Marton Dardai|Barnabas Nagy',
    ROU: 'Radu Dragusin|Nicolae Stanciu|Ianis Hagi|Razvan Marin|Florinel Coman|Denis Dragus|Valentin Mihaila|Dennis Man|Florin Tanase|Andrei Ratiu|Ionut Nedelcearu|Marius Marin|Alexandru Cicaldau|Louis Munteanu|Darius Olaru|Andrei Burca|Ionut Radu|Florin Nita|Catalin Carp|Valentin Ghita|Denis Alibec|Nicusor Bancu|George Puscas|Alexandru Mitrita|Nicolae Claudiu Stanciu|Andres Dumitrescu|Daniel Birligea|Alex Dobre|Olimpiu Morutan',
    GEO: 'Khvicha Kvaratskhelia|Giorgi Mamardashvili|Georges Mikautadze|Otar Kiteishvili|Giorgi Chakvetadze|Zuriko Davitashvili|Saba Lobjanidze|Nika Kvekveskiri|Guram Kashia|Giorgi Kochorashvili|Budu Zivzivadze|Jemal Tabidze|Luka Lochoshvili|Lasha Dvali|Giorgi Gocholeishvili|Anzor Mekvabishvili|Giorgi Loria|Irakli Azarovi|Levan Shengelia|Bachana Arabuli|Nika Sichinava',
    ISL: 'Albert Gudmundsson|Gylfi Sigurdsson|Hakon Haraldsson|Sverrir Ingi Ingason|Johann Berg Gudmundsson|Alfons Sampsted|Orri Oskarsson|Arnor Sigurdsson|Mikael Anderson|Hakon Arnar Haraldsson|Jon Dagur Thorsteinsson|Willum Thor Willumsson|Hordur Magnusson|Aron Gunnarsson|Hannes Halldorsson|Ogmundur Kristinsson|Isak Bergmann Johannesson|Andri Lucas Gudjohnsen|Daniel Leo Gretarsson|Stefan Teitur Thordarson|Kolbeinn Finnsson',
    FIN: 'Teemu Pukki|Lukas Hradecky|Joel Pohjanpalo|Glen Kamara|Robin Lod|Rasmus Schuller|Jere Uronen|Daniel O\'Shaughnessy|Nikolai Alho|Fredrik Jensen|Joni Kauko|Tim Sparv|Onni Valakari|Kaan Kairinen|Niklas Moisander|Lassi Lappalainen|Antti Niemi|Oliver Antman|Benjamin Kallman|Robert Ivanov|Santeri Hostikka',
    SVN: 'Jan Oblak|Benjamin Sesko|Jaka Bijol|Adam Gnezda Cerin|Petar Stojanovic|Timi Max Elsnik|Jan Mlakar|Andraz Sporar|Sandi Lovric|Josip Ilicic|Jasmin Kurtic|Miha Zajc|Domen Cerin|Erik Janza|Vanja Drkusic|Zan Karnicnik|Tamar Svetlin|Aljaz Casar|Mitja Ilenic|David Brekalo|Žan Medved|Jan Mlakar|Zan Vipotnik|Zan Zaletel|Luka Zahovic|Nejc Gradisar',
    CAN: 'Alphonso Davies|Jonathan David|Cyle Larin|Tajon Buchanan|Stephen Eustaquio|Ismael Kone|Alistair Johnston|Moise Bombito|Derek Cornelius|Milan Borjan|Maxime Crepeau|Jacob Shaffelburg|Liam Millar|Ali Ahmed|Richie Laryea|Sam Adekugbe|Mathieu Choiniere|Junior Hoilett|Kamal Miller|Jonathan Osorio|Tani Oluwaseyi|Promise David',
    AUS: 'Mathew Ryan|Harry Souttar|Mitchell Duke|Jackson Irvine|Aaron Mooy|Ajdin Hrustic|Martin Boyle|Riley McGree|Craig Goodwin|Nestory Irankunda|Alessandro Circati|Kye Rowles|Jordan Bos|Aziz Behich|Connor Metcalfe|Cameron Devlin|Cristian Volpato|Awer Mabil|Garang Kuol|Mitchell Langerak|Joel King|Milos Degenek|Lewis Miller|Mathew Leckie|Jason Cummings|Nishan Velupillay|Kusini Yengi|Cammy Devlin|Tom Rogic|Jamie Maclaren|Adam Taggart',
    CHI: 'Alexis Sanchez|Arturo Vidal|Ben Brereton Diaz|Claudio Bravo|Gary Medel|Charles Aranguiz|Mauricio Isla|Guillermo Maripan|Eduardo Vargas|Erick Pulgar|Marcelino Nunez|Diego Valdes|Brian Brereton|Alexander Jara|Francisco Sierralta|Paulo Diaz|Gabriel Suazo|Darío Osorio|Dario Osorio|Lucas Cepeda|Victor Davila|Ben Brereton|Alan Soria|Alexis Sanchez|Marcelo Diaz|Gabriel Arias',
    ECU: 'Moises Caicedo|Piero Hincapie|Willian Pacho|Enner Valencia|Pervis Estupinan|Kendry Paez|Gonzalo Plata|Jeremy Sarmiento|Angelo Preciado|Felix Torres|Alan Franco|Jose Cifuentes|Jackson Porozo|Joel Ordonez|Kevin Rodriguez|Michael Estrada|Carlos Gruezo|Alexander Dominguez|Hernan Galindez|John Yeboah|Leonardo Campana|Ayrton Preciado|Sebastian Mendez|Nilson Angulo|Alan Minda|Anthony Valencia|Jordy Alcivar|Alan Franco|Gonzalo Plata',
    PAR: 'Miguel Almiron|Julio Enciso|Antonio Sanabria|Gustavo Gomez|Omar Alderete|Ramon Sosa|Damian Bobadilla|Diego Gomez|Matias Galarza|Mauricio Magalhaes|Fabian Balbuena|Angel Romero|Adam Bareiro|Gustavo Velazquez|Alex Arce|Andres Cubas|Hugo Cuenca|Robert Morales|Kaku|Alejandro Romero Gamarra|Gaston Gimenez|Bruno Valdez',
    PER: 'Gianluca Lapadula|Paolo Guerrero|Andre Carrillo|Renato Tapia|Yoshimar Yotun|Edison Flores|Pedro Gallese|Luis Advincula|Carlos Zambrano|Marcos Lopez|Christian Cueva|Piero Quispe|Alex Valera|Joao Grimaldo|Wilder Cartagena|Miguel Araujo|Anderson Santamaria|Raziel Garcia|Jhilmar Lora|Oliver Sonne|Matias Succar|Luis Abram|Alexander Callens',
    VEN: 'Salomon Rondon|Yangel Herrera|Jhon Murillo|Darwin Machis|Tomas Rincon|Jefferson Savarino|Wilker Angel|Josef Martinez|Yeferson Soteldo|Eduard Bello|Telasco Segovia|Cristian Casseres|Jhon Chancellor|Nahuel Ferraresi|Rafael Romo|Alexander Gonzalez|Jon Aramburu|Bryant Ramírez|Eric Ramirez|Gleiker Mendoza|Jesus Ramirez|Ronald Hernandez|Oscar Gonzalez|Cristian Cásseres',
    ZAM: 'Patson Daka|Fashion Sakala|Enock Mwepu|Kings Kangwa|Lubambo Musonda|Emmanuel Banda|Rodrick Kabwe|Frankie Musonda|Kalaba|Stoppila Sunzu|Clatous Chama|Brian Mwila|Lameck Banda|Evans Kangwa|Tapson Kaseba|Spencer Sautu|Kennedy Musonda|Walter Bwalya|Collins Sichone|Benson Sakala|Joseph Sabobo|Prince Mumba|Edward Chilufya|Owen Tembo|Ronald Kampamba|Jack Matandiko',
    MLI: 'Yves Bissouma|Amadou Haidara|Moussa Doumbia|Diadie Samassekou|Moussa Djenepo|Moussa Marega|Hamari Traore|Kalifa Coulibaly|Ibrahima Sissoko|Cheick Doucoure|Falaye Sacko|Adama Traore|Lassana Coulibaly|Hamidou Keyta|Nene Dorgeles|Kamory Doumbia|Sekou Koita|El Bilal Toure|Massadio Haidara|Mohamed Camara|Lassine Sinayoko|Boubacar Traore|Mamadou Fofana|Ibrahima Kone|Habib Maiga|Mahamadou Diarra|Samba Diakite|Yoro Sidibe|Mamadou Sylla|Sikou Niakate|Dorgeles Nene|Yusuf Yazici|Bakary Sako|Abdoulaye Doucoure|Lamine Diaby|Salif Keita|Sadio Camara',
    GUI: 'Naby Keita|Serhou Guirassy|Amadou Diawara|Aguibou Camara|Mohamed Bayo|Francois Kamano|Sory Kaba|Ilaix Moriba|Mohamed Camara|Ibrahima Conte|Abdoulaye Toure|Morgan Guilavogui|Bobo Balde|Ibrahima Diarra|Aly Keita|Mohamed Diawara|Jose Kante|Mamadou Kone|Pablo Pablo|Boubacar Fofana|Ousmane Camara|Mamadou Sylla|Antoine Conte|Ousmane Barry|Thierno Barry|Yadaly Diaby|Sekou Diawara|Ibrahima Sory Sow|Ibrahima Diakite',
    GAB: 'Pierre-Emerick Aubameyang|Denis Bouanga|Mario Lemina|Bruno Ecuele Manga|Guélor Kanga|Guelor Kanga|Aaron Appindangoye|Jim Allevinah|Axel Meye|Shavy Babicka|Lloyd Palun|Eric Bocoum|Yannick Obiang|Louis Autchanga|Anthony Oyono|Didier Ndong|Alex Moucketou-Moussounda|Sidney Obissa|Emerson Hyndman|Dylan Bahamboula|Pierre Obame|Henri Junior Bekalé|Johan Obiang|Junior Ayeboua|Hans Nzoughe|Aubameyang',
    DRC: 'Cedric Bakambu|Yoane Wissa|Chancel Mbemba|Arthur Masuaku|Aaron Wan-Bissaka|Gael Kakuta|Dieumerci Mbokani|Theo Bongonda|Fiston Mayele|Silas Katompa Mvumpa|Silas Wamangituka|Samuel Moutoussamy|Edo Kayembe|Meschak Elia|Henock Inonga|Marcel Tisserand|Joris Kayembe|Brian Cipenga|Gaël Kakuta|Cedric Bakambu|Charles Pickel|Noah Sadiki|Yannick Bolasie|Simon Banza|Nathanael Mbuku|Nathanaël Mbuku|Grady Diangana|Jackson Muleka|Ngal\'ayel Mukau',
    TUN: 'Wahbi Khazri|Hannibal Mejbri|Ellyes Skhiri|Youssef Msakni|Ali Maaloul|Montassar Talbi|Dylan Bronn|Aissa Laidouni|Seifeddine Jaziri|Anis Ben Slimane|Naim Sliti|Mohamed Drager|Ali Abdi|Bechir Ben Said|Aymen Dahmen|Taha Yassine Khenissi|Elias Achouri|Elias Saad|Mortadha Ben Ouanes|Omar Rekik|Hamza Mathlouthi|Fakhreddine Ben Youssef|Mohamed Ali Ben Romdhane|Issam Jebali|Yan Valery|Wajdi Kechrida|Ghaylen Chaaleli|Hamza Rafia',
    ZAF: 'Percy Tau|Lyle Foster|Themba Zwane|Teboho Mokoena|Ronwen Williams|Khuliso Mudau|Siyanda Xulu|Thulani Hlatshwayo|Mothobi Mvala|Aubrey Modiba|Bongani Zungu|Lebo Mothiba|Thapelo Morena|Evidence Makgopa|Oswin Appollis|Sphephelo Sithole|Relebohile Mofokeng|Mihlali Mayambela|Kermit Erasmus|Bradley Grobler|Keagan Dolly|Ethan Brooks|Luke Le Roux|Grant Margeman|Elias Mokwana|Lyle Lakay|Teboho Mokoena|Samukele Kabini|Iqraam Rayners|Cassius Mailula',
    BIH: 'Edin Dzeko|Miralem Pjanic|Ermedin Demirovic|Sead Kolasinac|Rade Krunic|Amar Dedic|Anel Ahmedhodzic|Ermin Bicakcic|Haris Hajradinovic|Benjamin Tahirovic|Kerim Alajbegovic|Esmir Bajraktarevic|Ivan Basic|Gojko Cimirot|Amir Hadziahmetovic|Smail Prevljak|Amar Memic|Stjepan Loncar|Nikola Katic|Tarik Muharemovic|Siad Haksabanovic|Kenan Pirić|Nihad Mujakic|Anel Ahmedhodzic|Rade Krunić|Armin Gigovic|Armin Hodzic|Dennis Hadzikadunic|Semir Telalovic|Edin Visca|Muhamed Besic|Ermin Bičakčić|Ibrahim Sehic|Nikola Vasilj',
    ALB: 'Armando Broja|Berat Djimsiti|Kristjan Asllani|Nedim Bajrami|Thomas Strakosha|Elseid Hysaj|Ylber Ramadani|Rey Manaj|Myrto Uzuni|Jasir Asani|Ernest Muci|Mirlind Daku|Arber Hoxha|Marash Kumbulla|Amir Abrashi|Taulant Xhaka|Ardian Ismajli|Klaus Gjasula|Naser Aliji|Ermir Lenjani|Mario Mitaj|Qazim Laci|Kristian Dollaku|Sokol Cikalleshi|Medon Berisha|Daniel Dobra|Ivan Balliu|Ardit Toska|Jonas Mara',
    KOS: 'Milot Rashica|Vedat Muriqi|Amir Rrahmani|Arber Zeneli|Elvis Rexhbecaj|Florent Hadergjonaj|Fidan Aliti|Lirim Kastrati|Ermal Krasniqi|Edon Zhegrova|Mergim Vojvoda|Herolind Shala|Valon Berisha|Bersant Celina|Ardian Ismajli|Mërgim Vojvoda|Lumbardh Dellova|Zymer Bytyqi|Muharrem Jashari|Leart Paqarada|Besnik Hasi|Albion Rrahmani|Rround Berisha|Ilir Krasniqi|Ermal Krasniqi|Doni Arifi|Valon Behrami|Naser Aliji|Ibrahim Drešević|Alban Lafont|Blerim Dzemaili|Albert Rusi|Arbër Hoxha|Edon Zhegrova|Lindon Selahi',
    MNE: 'Stevan Jovetic|Stefan Mugosa|Nikola Vukcevic|Adam Marusic|Vladimir Jovovic|Marko Jankovic|Stefan Savic|Risto Radunovic|Nikola Krstovic|Sead Haksabanovic|Vukasin Jovanovic|Marko Vesovic|Matija Sarkic|Danijel Petkovic|Mirko Ivanic|Marko Simic|Fatos Beciraj|Nikola Sipcic|Igor Ivanovic|Nikola Vujnovic|Dejan Damjanovic|Stevan Jovetic|Zarko Tomasevic|Ognjen Vukojevic|Bojan Matic',
    MKD: 'Goran Pandev|Eljif Elmas|Enis Bardhi|Ezgjan Alioski|Stefan Ristovski|Darko Velkovski|Aleksandar Trajkovski|Ilija Nestorovski|Visar Musliu|Boban Nikolov|Daniel Avramovski|Jani Atanasov|Ivan Trickovski|Stole Dimitrievski|Tihomir Kostadinov|Arijan Ademi|Ferhan Hasani|Bojan Miovski|Ljupco Doriev|Dorian Babunski|Nikola Serafimov|Ezgjan Alioski|Marjan Radeski',
    ISR: 'Manor Solomon|Eran Zahavi|Dor Peretz|Omer Atzili|Bibras Natcho|Mu\'nas Dabbur|Oscar Gloukh|Dor Turgeman|Neta Lavi|Eli Dasa|Hatem Abd Elhamed|Gil Dror|Ofri Arad|Mohammed Abu Fani|Roy Revivo|Ben Sahar|Itay Shechter|Tal Ben Haim|Ori Dahan|Shon Weissman|Ran Binyamin|Nir Bitton|Liel Abada|Yarden Shua|Doron Leidner|Sagiv Yehezkel|Idan Nachmias|Oren Biton|Elias Rodriguez',
    BUL: 'Dimitar Berbatov|Ivelin Popov|Kiril Despodov|Aleksandar Tonev|Andrey Galabinov|Iliyan Mitsanski|Nikolay Bodurov|Valentin Antov|Ivan Ivanov|Georgi Kostadinov|Aleks Nitkovski|Svetoslav Dyakov|Strahil Popov|Georgi Yomov|Martin Minchev|Todor Nedelev|Bozhidar Chorbadzhiyski|Plamen Iliev|Dimitar Iliev|Anton Nedyalkov|Stanislav Manolev|Radoslav Kirilov|Mihail Aleksandrov|Spas Delev|Ismail Isa|Antonio Vutov|Ivaylo Chochev|Georgi Kitanov|Petar Kulev',
    BLR: 'Maksim Skavysh|Stanislav Dragun|Denis Polyakov|Igor Stasevich|Nikita Naumov|Ivan Maevski|Aleksandr Hleb|Pavel Savitski|Vitaliy Lisakovich|Mikhail Gordeichuk|Roman Yuzepchuk|Dmitri Antilevsky|Aleksey Rios|Valeri Gromyko|Aleksandr Martynovich|Sergei Politevich',
    RUS: 'Artem Dzyuba|Aleksandr Golovin|Aleksandr Golovin|Fedor Smolov|Daler Kuzyaev|Mario Fernandes|Denis Cheryshev|Aleksey Miranchuk|Anton Miranchuk|Aleksandr Sobolev|Magomed Ozdoev|Georgi Dzhikiya|Igor Diveev|Matvei Safonov|Matvey Safonov|Igor Akinfeev|Aleksandr Samedov|Roman Zobnin|Fyodor Kudryashov|Dmitri Poloz|Alexei Ionov|Aleksey Batrakov|Arsen Zakharyan|Fedor Chalov|Konstantin Tyukavin|Maksim Mukhin|Nikolai Komlichenko|Roman Evgeniev|Aleksandr Kokorin|Aleksandr Erokhin|Ivan Oblyakov|Pavel Mamaev',
    SYR: 'Omar Khrbin|Omar Al Somah|Mahmoud Al-Mawas|Fahd Youssef|Pablo Sabbag|Aiham Ousou|Osama Omari|Mohammed Osman|Ahmad Al Saleh|Ahmad Al Salih|Hussein Jwayed|Mardik Mardikian|Mohammad Marmour|Mahmoud Al Baher|Ahmad Faqa|Abd Al Rahman Barakat|Alaa Dali|Youssef Qalfa|Mohamed Al Hallak|Thaer Krouma|Jehad Al Baour|Mahmoud Al Aswad|Sandy Sabbah|Hamid Mido|Moayad Ajan',
    LBN: 'Hilal El-Helwe|Soony Saad|Bassel Jradi|Joan Oumari|Hassan Maatouk|Mohamad Haidar|Hussein Zein|Ali Hamam|Maher Sabra|Ahmad Hijazi|Kassem El Zein|Khalil Bader|Hassan Chaito|Moussa Hojeij|Walid Shour|Karim Darwich|Haytham Faour|Karim Abou Zeid|Mohamad Kdouh|Samir Ayass|Nader Matar|Ali Al Haj|Mohammed Haidar|Ahmad Zreik|Mahmoud Ayoub',
    DZA: ''
  };
  const NATTAB = {};
  (function () {
    function nk(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ß/g, 'ss').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
    NATTAB._nk = nk;
    Object.keys(NATTAB_SRC).forEach(function (code) {
      const c = code === 'DZA' ? 'ALG' : code;
      String(NATTAB_SRC[code]).split('|').forEach(function (nm) { const k = nk(nm); if (k && !NATTAB[k]) NATTAB[k] = c; });
    });
  })();
  const NAT_FIRSTNAME_OK = { vitinha: 1, pedri: 1, gavi: 1, rodri: 1, raphinha: 1, neymar: 1, casemiro: 1, alisson: 1, ederson: 1, marquinhos: 1, fabinho: 1, danilo: 1, pepe: 1, jorginho: 1, koke: 1, isco: 1, nacho: 1, kepa: 1, bono: 1, pedro: 1, wesley: 1, endrick: 1, rodrygo: 1, savinho: 1, antony: 1, richarlison: 1, estevao: 1, willian: 1, zizo: 1, trezeguet: 1, kaka: 1, hulk: 1, dudu: 1, rafinha: 1, fred: 1, gerson: 1, arthur: 1, paulinho: 1, rony: 1, gabigol: 1, bremer: 1, igor: 1 };
  function natGuess(nameRaw, id) {
    const nk = NATTAB._nk;
    const k = nk(nameRaw);
    if (!k) return null;
    if (NATTAB[k]) return NATTAB[k];
    const toks = k.split(' ');
    const last = toks[toks.length - 1];
    const first = toks[0];
    // úplné meno bez diakritiky: napr. "kylian mbappe"
    if (toks.length === 1 && NATTAB[first]) return NATTAB[first];
    if (toks.length > 1) {
      const nm2 = toks.slice(-2).join(' ');
      if (NATTAB[nm2]) return NATTAB[nm2];
      if (toks[toks.length - 1] === 'jr' || toks[toks.length - 1] === 'junior') { const pf = toks.slice(0, -1).join(' ') + ' junior'; if (NATTAB[pf] || NATTAB[toks[0] + ' jr']) return NATTAB[pf] || NATTAB[toks[0] + ' jr']; }
    }
    const raw = String(nameRaw);
    const x = det(id + '|g');
    function ch(list) { return list[Math.floor(det(id + '|h') * list.length)]; }
    if (x > 0.78) return null;
    const rawLast = raw.toLowerCase().split(/\s+/).pop();
    if (/ić$/.test(rawLast)) return ch(['SRB', 'SRB', 'CRO', 'CRO']);
    if (/(sson|strom|gren|qvist)$/.test(last)) return 'SWE';
    if (/(ski|ska|wicz|czyk|owski|ewski)$/.test(last)) return 'POL';
    if (/(oglu|oğlu)$/.test(last) || /[ğışİ]/.test(raw.toLowerCase())) return 'TUR';
    if (/^(van|de|den|der|ter)$/.test(first) || /^(van|den|ter) /.test(k)) return 'NED';
    if (/^(mc|mac)/.test(last) || /^o /.test(k)) return ch(['SCO', 'IRL']);
    if (/(inho|inha|zinho|ão|ao)$/.test(last) && toks.length <= 2) return 'BRA';
    if (/(ez|es)$/.test(last) && /[áéíóúñ]/.test(raw.toLowerCase())) return ch(['ESP', 'ESP', 'ARG', 'MEX', 'COL']);
    if (/(etti|ini|ello|elli|ardi|ucci|eri|oni|one|ano|ino)$/.test(last)) return 'ITA';
    if (/(diallo|traore|camara|kone|sow|ndiaye|diop|cisse|sissoko|keita|sane|toure|dembele|konate|fofana|coulibaly|doumbia|sylla|bah|barry|sidibe|kante|diakite|diawara|niakhate|gueye|sarr|ba|fall|faye|ndoye|mbaye|sakho|badji|sanogo|diomande|kouassi|yeo)$/.test(last)) return ch(['SEN', 'MLI', 'CIV', 'GUI', 'FRA', 'FRA']);
    if (/^(el|al|ben|abdel|abd|ait|bou)\b/.test(first) || /^(el|al|ben|abdel|ait) /.test(k)) return ch(['MAR', 'ALG', 'EGY', 'MAR']);
    if (/(mann|stein|berg|kamp|meyer|meier|schmidt|müller|muller|schneider|weber|fischer|wagner|becker|hoffmann|koch|richter|klein|wolf|schroder|neumann|schwarz|zimmermann|braun|kruger|hartmann|lange|werner|krause|lehmann|kohler|herrmann|konig|walter|maier|mayer|huber|kaiser|fuchs|peters|lang|scholz|moller|weiss|jung|hahn|vogel|friedrich|keller|gunther|frank|berger|winkler|roth|beck|lorenz|baumann|franke|albrecht|schuster|simon|ludwig|bohm|winter|kraus|martin|schumacher|kramer|vogt|stock|otto|sommer|gross|seidel|heinrich|brandt|haas|schreiber|graf|schulte|dietrich|ziegler|kuhn|kuhne|pohl|engel|horn|busch|bergmann|thomas|voigt|sauer|arnold|wolff|pfeiffer)$/.test(last)) return 'GER';
    return null;
  }

  function natFor(id, lgc, name) {
    if (name) { const g = natGuess(name, id); if (g) return g; }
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
      const p = { id: id, name: r.name, club: club, lg: lg, t: LGBY[lg].t, pos: pos, alt: alt, age: r.age || 25, ovr: Math.round(r.ovr), nat: natFor(id, LGBY[lg].c, r.name) };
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
  function sellValue(c) { return Math.max(60, Math.floor(cardPrice(c) * 0.6)); }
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
  function chemCalc(cards, slots, ignorePos, coach) {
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
    const fits = cards.map(function (c, i) { return c ? (ignorePos ? { ok: true, pen: 0 } : fitInfo(slots[i], DB.byId[c.p])) : null; });
    const bonus = cards.map(function () { return 0; });
    cards.forEach(function (c, i) {
      if (!c || !fits[i].ok) return;
      const B = BOOST[c.r]; if (!B) return;
      if (B.self) bonus[i] += B.self;
      if (B.team) {
        const pp = DB.byId[c.p];
        cards.forEach(function (d, j) { if (j !== i && d && DB.byId[d.p][B.team[0]] === pp[B.team[0]]) bonus[j] += B.team[1]; });
      }
    });
    if (coach) cards.forEach(function (c, i) {
      if (!c || !fits[i].ok) return;
      const pp = DB.byId[c.p];
      if (coach.lg && pp.lg === coach.lg) bonus[i] += 1;
      if (coach.nat && pp.nat === coach.nat) bonus[i] += 1;
    });
    let total = 0;
    const per = cards.map(function (c, i) {
      if (!c) return { chem: 0, pen: 40, ok: false, bonus: 0 };
      const p = DB.byId[c.p];
      const f = fits[i];
      let ch = 0, bo = 0;
      if (f.ok) {
        const base = clubPts(c.r === 'icon' ? 3 : cc[p.club] || 0) + natPts(nc[p.nat] || 0) + lgPts(lc[p.lg] || 0);
        ch = Math.min(3, base);
        if (c.r === 'icon' || c.r === 'hero') ch = 3;
        const nb = Math.min(3, ch + bonus[i]);
        bo = nb - ch; ch = nb;
      }
      total += ch;
      return { chem: ch, pen: f.pen, ok: f.ok, bonus: bo };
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
  //  UPDATE 10: BONUSY CHÉMIE, DRESY, AVATARY, PREDMETY, XP
  // ------------------------------------------------------------------
  const BOOST = {
    icon: { self: 3, team: ['nat', 1] }, hero: { self: 3, team: ['lg', 1] }, foot: { self: 2, team: ['club', 1] },
    tots: { self: 1, team: ['lg', 1] }, toty: { self: 2, team: ['nat', 1] }, tott: { self: 1 }, cent: { self: 1, team: ['club', 1] },
    thun: { self: 1 }, fant: { self: 1 }, rtk: { self: 1 }, ots: { self: 1 }, fs: { self: 1 }, rec: { self: 1 }
  };
  const BKEY = { nat: 'národnosti', lg: 'ligy', club: 'klubu' };
  function boostText(r) {
    const b = BOOST[r]; if (!b) return '';
    const t = [];
    if (b.self) t.push('sebe +' + b.self + ' chémia');
    if (b.team) t.push('spoluhráčom z rovnakej ' + BKEY[b.team[0]].replace('národnosti', 'národnosti').replace('ligy', 'ligy').replace('klubu', 'klubu') + ' +' + b.team[1]);
    return 'Bonus: ' + t.join(', ');
  }

  // známe farby klubov: [c1, c2, vzor]
  const KITCLR = [
    ['inter', '#0068a8', '#111111', 1], ['manchester city', '#6cabdd', '#ffffff', 0], ['manchester utd', '#da291c', '#ffffff', 0], ['manchester united', '#da291c', '#ffffff', 0],
    ['liverpool', '#c8102e', '#f6eb61', 0], ['chelsea', '#034694', '#ffffff', 0], ['arsenal', '#ef0107', '#ffffff', 5], ['tottenham', '#f4f4f4', '#132257', 0],
    ['newcastle', '#222222', '#ffffff', 1], ['west ham', '#7a263a', '#1bb1e7', 5], ['aston villa', '#670e36', '#95bfe5', 5], ['everton', '#003399', '#ffffff', 0],
    ['real madrid', '#f5f5f5', '#febe10', 0], ['barcelona', '#a50044', '#004d98', 1], ['atl', '#cb3524', '#ffffff', 1], ['sevilla', '#f5f5f5', '#d71920', 0],
    ['valencia', '#f5f5f5', '#f08a00', 0], ['villarreal', '#f4d01d', '#005187', 0], ['real sociedad', '#0067b1', '#ffffff', 1], ['athletic', '#ee2523', '#ffffff', 1],
    ['juventus', '#f4f4f4', '#111111', 1], ['milan', '#fb090b', '#111111', 1], ['napoli', '#12a0d7', '#ffffff', 0], ['roma', '#8e1f2f', '#f0bc42', 0],
    ['lazio', '#87d8f7', '#ffffff', 0], ['atalanta', '#1e71b8', '#111111', 1], ['fiorentina', '#5b2a86', '#ffffff', 0],
    ['bayern', '#dc052d', '#ffffff', 0], ['dortmund', '#fde100', '#111111', 0], ['leverkusen', '#e32221', '#111111', 0], ['leipzig', '#f4f4f4', '#dd0741', 0],
    ['frankfurt', '#e1000f', '#111111', 0], ['stuttgart', '#f4f4f4', '#e32219', 2], ['paris', '#004170', '#da291c', 3], ['marseille', '#f4f4f4', '#2faee0', 0],
    ['lyon', '#f4f4f4', '#1f4aa8', 2], ['monaco', '#e8112d', '#ffffff', 4], ['lille', '#e01e13', '#ffffff', 0], ['benfica', '#e30613', '#ffffff', 0],
    ['porto', '#00428c', '#ffffff', 1], ['sporting', '#008057', '#ffffff', 2], ['braga', '#d3122e', '#ffffff', 0], ['ajax', '#f4f4f4', '#d2122e', 3],
    ['psv', '#ee1c25', '#ffffff', 0], ['feyenoord', '#ee1c25', '#ffffff', 4], ['galatasaray', '#fdb913', '#a90432', 4], ['fenerbah', '#fcdc00', '#002e6d', 1],
    ['besiktas', '#111111', '#ffffff', 1], ['celtic', '#18a14b', '#ffffff', 2], ['rangers', '#1b458f', '#ffffff', 0], ['brugge', '#005ea8', '#111111', 1],
    ['anderlecht', '#4a2c7a', '#ffffff', 0], ['genk', '#1f4aa8', '#ffffff', 0]
  ];
  const KIT_FALL = [['#d62828', '#ffffff'], ['#1d4ed8', '#ffffff'], ['#16a34a', '#ffffff'], ['#f59e0b', '#111111'], ['#7c3aed', '#ffffff'], ['#0ea5e9', '#111111'], ['#111111', '#facc15'], ['#f5f5f5', '#1d4ed8'], ['#be185d', '#ffffff'], ['#0f766e', '#fde68a'], ['#9a3412', '#fde68a'], ['#475569', '#ffffff']];
  const KITC = {};
  function clubKit(club) {
    if (KITC[club]) return KITC[club];
    const lc = String(club).toLowerCase();
    let k = null;
    for (let i = 0; i < KITCLR.length; i++) if (lc.indexOf(KITCLR[i][0]) >= 0) { k = { c1: KITCLR[i][1], c2: KITCLR[i][2], pat: KITCLR[i][3] }; break; }
    if (!k) { const f = KIT_FALL[h32('k' + club) % KIT_FALL.length]; k = { c1: f[0], c2: f[1], pat: h32('p' + club) % 6 }; }
    KITC[club] = k; return k;
  }

  // ---------- AVATARY ----------
  const SKIN = ['#f6d2b0', '#eab98d', '#d29a6a', '#b87c4f', '#8d5a36', '#5c3a22'];
  const HAIR = ['#1b1b1b', '#3b2412', '#6b4423', '#c28a3a', '#d9d4c8', '#8c2f1b'];
  const AVC = {};
  function avatarSvg(c, cls) {
    const key = c.p + '|' + c.r;
    if (AVC[key]) return AVC[key];
    const p = DB.byId[c.p]; if (!p) return '';
    const hs = h32('av' + p.id);
    const R = RAR[c.r] || RAR.gc;
    let skin = SKIN[hs % 6], hair = HAIR[(hs >>> 3) % 6], style = (hs >>> 6) % 8, beard = (hs >>> 9) % 4;
    if (c.r === 'icon') { skin = ['#e8d3b4', '#d9bb94', '#c79f72'][hs % 3]; hair = HAIR[4 + (hs % 2)]; hair = (hs % 3 === 0) ? '#d9d4c8' : hair; }
    if (p.age >= 33 && c.r !== 'icon' && (hs & 3) === 0) hair = '#cfcbc0';
    if (beard === 3) beard = 0;
    const gk = p.pos === 'GK';
    const k = clubKit(p.club);
    const s1 = gk ? '#2fbf71' : k.c1, s2 = gk ? '#14301f' : k.c2;
    const dark = function (x) { return x; };
    let b = '';
    if (c.r === 'hero') b += '<path d="M-1 44 L4 27 L20 23 L36 27 L41 44Z" fill="#c0392b"/><path d="M4 27 L20 23 L36 27" fill="none" stroke="#ffd34d" stroke-width="1.2"/>';
    if (c.r === 'icon') b += '<circle cx="20" cy="22" r="19.2" fill="none" stroke="#e7c35a" stroke-width="1.3" opacity=".85"/><circle cx="20" cy="22" r="16.5" fill="#ffffff" opacity=".18"/>';
    // vlasy (zadná vrstva)
    if (style === 2) b += '<circle cx="20" cy="9" r="10.5" fill="' + hair + '"/>';
    if (style === 3) b += '<path d="M10 10 C9 -1 31 -1 30 10 L32 28 L27 28 L27 12 L13 12 L13 28 L8 28Z" fill="' + hair + '"/>';
    // telo
    b += '<path d="M2 44 C2 29 10 25.5 20 25.5 C30 25.5 38 29 38 44Z" fill="' + s1 + '"/>';
    if (k.pat === 1 && !gk) b += '<path d="M10 28 V44 M15 26 V44 M20 25.5 V44 M25 26 V44 M30 28 V44" stroke="' + s2 + '" stroke-width="2.2" opacity=".9"/>';
    if (k.pat === 2 && !gk) b += '<path d="M3 34 H37 M2.5 39.5 H37.5" stroke="' + s2 + '" stroke-width="2.4"/>';
    if (k.pat === 3 && !gk) b += '<path d="M16 25.6 H24 V44 H16Z" fill="' + s2 + '"/>';
    if (k.pat === 4 && !gk) b += '<path d="M8 27 L30 44 H38 V40 L14 26Z" fill="' + s2 + '" opacity=".9"/>';
    b += '<path d="M14.5 25.8 L20 31.5 L25.5 25.8" fill="none" stroke="' + s2 + '" stroke-width="2" stroke-linejoin="round"/>';
    b += '<rect x="17" y="20" width="6" height="6" rx="2" fill="' + skin + '"/><rect x="17" y="22.5" width="6" height="2" fill="#000" opacity=".12"/>';
    // hlava
    b += '<circle cx="11.6" cy="14.6" r="1.7" fill="' + skin + '"/><circle cx="28.4" cy="14.6" r="1.7" fill="' + skin + '"/>';
    b += '<ellipse cx="20" cy="14" rx="8.2" ry="9.4" fill="' + skin + '"/>';
    if (beard === 1) b += '<path d="M12.5 15 C12.5 23 27.5 23 27.5 15 C25 19 15 19 12.5 15Z" fill="' + hair + '" opacity=".28"/>';
    if (beard === 2) b += '<path d="M11.8 14.5 C11.5 25 28.5 25 28.2 14.5 C26 19.5 14 19.5 11.8 14.5Z" fill="' + hair + '"/><path d="M16.5 19.6 Q20 21.2 23.5 19.6" stroke="' + skin + '" stroke-width="1.2" fill="none"/>';
    // vlasy (predná vrstva)
    if (style === 0) b += '<path d="M11.4 12 C10.6 4.2 16 3 20 3 C24 3 29.4 4.2 28.6 12 C26.2 8.8 22.5 8 20 8 C17.5 8 13.8 8.8 11.4 12Z" fill="' + hair + '"/>';
    if (style === 1) b += '<path d="M11.8 11.5 C11.5 5 16 4.2 20 4.2 C24 4.2 28.5 5 28.2 11.5 C26 8.6 22.5 8.2 20 8.2 C17.5 8.2 14 8.6 11.8 11.5Z" fill="' + hair + '" opacity=".7"/>';
    if (style === 2) b += '<path d="M12 11 C14 8 26 8 28 11 C26 9.5 14 9.5 12 11Z" fill="' + hair + '"/>';
    if (style === 3) b += '<path d="M11.4 12 C10.6 4.2 16 3 20 3 C24 3 29.4 4.2 28.6 12 C25 7.8 15 7.8 11.4 12Z" fill="' + hair + '"/>';
    if (style === 4) b += '<path d="M11.4 12 C10.6 4.2 16 3 20 3 C24 3 29.4 4.2 28.6 12 C26.2 8.8 22.5 8 20 8 C17.5 8 13.8 8.8 11.4 12Z" fill="' + hair + '"/><circle cx="20" cy="2.6" r="3.4" fill="' + hair + '"/>';
    if (style === 5) b += '<path d="M18 1.8 L22 1.8 L22.8 9 L17.2 9Z" fill="' + hair + '"/><path d="M11.8 11 C12 8.8 15 8.4 17.4 8.8 L17.2 9.6 C15 9.4 13 10 11.8 11Z M28.2 11 C28 8.8 25 8.4 22.6 8.8 L22.8 9.6 C25 9.4 27 10 28.2 11Z" fill="' + hair + '" opacity=".6"/>';
    if (style === 6) b += '<ellipse cx="16" cy="6.4" rx="2.6" ry="1.2" fill="#fff" opacity=".35"/>';
    if (style === 7) b += '<circle cx="13.5" cy="7.2" r="3" fill="' + hair + '"/><circle cx="18" cy="4.8" r="3.2" fill="' + hair + '"/><circle cx="23" cy="4.8" r="3.2" fill="' + hair + '"/><circle cx="26.8" cy="7.4" r="3" fill="' + hair + '"/>';
    // tvár
    const mood = (hs >>> 12) % 3;
    b += '<circle cx="16.4" cy="14.2" r="1" fill="#17110c"/><circle cx="23.6" cy="14.2" r="1" fill="#17110c"/>';
    b += '<path d="M14.6 11.6 Q16.4 10.6 18 11.4 M22 11.4 Q23.6 10.6 25.4 11.6" stroke="' + hair + '" stroke-width="1" fill="none" stroke-linecap="round"/>';
    b += mood === 0 ? '<path d="M17.4 18.6 Q20 20.4 22.6 18.6" stroke="#6b2f22" stroke-width="1.1" fill="none" stroke-linecap="round"/>' : mood === 1 ? '<path d="M17.6 18.8 H22.4" stroke="#6b2f22" stroke-width="1.1" stroke-linecap="round"/>' : '<path d="M17.2 18.4 Q20 19.8 22.8 18.2" stroke="#6b2f22" stroke-width="1.1" fill="none" stroke-linecap="round"/>';
    b += '<path d="M20 15 L19 17.2 H21" stroke="#000" stroke-width=".7" fill="none" opacity=".25"/>';
    if (c.r === 'tots' || c.r === 'toty' || c.r === 'tott') b += '<path d="M34 5 l1.2 2.6 2.8.3-2.1 1.9.6 2.8-2.5-1.4-2.5 1.4.6-2.8-2.1-1.9 2.8-.3z" fill="#ffe27a"/>';
    if (c.r === 'foot') b += '<path d="M11.4 7 C16 4 24 4 28.6 7" stroke="#ff8a1f" stroke-width="1.6" fill="none"/>';
    if (c.r === 'wild') b += '<path d="M10.8 8.2 C12 3.2 28 3.2 29.2 8.2 L28 9.4 C25 7.4 15 7.4 12 9.4Z" fill="#e8f6ff"/><circle cx="20" cy="2.8" r="2" fill="#fff"/>';
    const svg = '<svg class="im" viewBox="0 0 40 44">' + b + '</svg>';
    AVC[key] = svg;
    return svg;
  }

  // ---------- PREDMETY (spotrebné predmety klubu) ----------
  const COLORS = ['#e63946', '#1d4ed8', '#16a34a', '#facc15', '#ffffff', '#111111', '#f97316', '#7c3aed', '#0ea5e9', '#be185d', '#0f766e', '#9a3412',
    '#6cabdd', '#800020', '#fb7185', '#84cc16', '#14b8a6', '#a3a3a3', '#fde68a', '#1e293b', '#c026d3', '#65a30d', '#b45309', '#38bdf8'];
  const PAT_N = ['Jednofarebný', 'Pruhy', 'Obruče', 'Stredný pás', 'Šerpa', 'Rukávy', 'Polovica', 'Šachovnica'];
  const BADGE_TOTAL = 30;
  const ITYPES = { kit: 'Dres', badge: 'Znak', pat: 'Motív', col: 'Farba' };
  function invFresh(seed) {
    const r = sr('inv|' + seed);
    return { kits: [], badges: [0, 2, 4, 8], pats: [0, 1, 2], cols: COLORS.slice(0, 8) };
  }
  function allKitClubs() {
    const m = {}; DB.players.forEach(function (p) { if (p.club) m[p.club] = 1; });
    return Object.keys(m).sort();
  }
  let KITCLUBS = null;
  function kitClubs() { if (!KITCLUBS) KITCLUBS = allKitClubs(); return KITCLUBS; }
  function itemPool(type) {
    const inv = S.inv;
    if (type === 'kit') return kitClubs().filter(function (c) { return inv.kits.indexOf(c) < 0; });
    if (type === 'badge') { const a = []; for (let i = 0; i < BADGE_TOTAL; i++) if (inv.badges.indexOf(i) < 0) a.push(i); return a; }
    if (type === 'pat') { const a = []; for (let i = 0; i < PAT_N.length; i++) if (inv.pats.indexOf(i) < 0) a.push(i); return a; }
    return COLORS.filter(function (c) { return inv.cols.indexOf(c) < 0; });
  }
  function giveItem(type, rnd) {
    rnd = rnd || Math.random;
    const pool = itemPool(type);
    if (!pool.length) { addCoins(300); return { type: type, none: true, txt: ITYPES[type] + ' (už máš všetko → 300 coinov)' }; }
    const it = pool[Math.floor(rnd() * pool.length)];
    const inv = S.inv;
    if (type === 'kit') inv.kits.push(it); else if (type === 'badge') inv.badges.push(it); else if (type === 'pat') inv.pats.push(it); else inv.cols.push(it);
    return { type: type, id: it, txt: ITYPES[type] + ': ' + itemName(type, it) };
  }
  function itemName(type, id) {
    if (type === 'kit') return id;
    if (type === 'badge') return 'Znak #' + (id + 1);
    if (type === 'pat') return PAT_N[id];
    return id;
  }
  function itemPreview(type, id, sz) {
    sz = sz || 52;
    if (type === 'kit') { const k = clubKit(id); return kitSvg(k.c1, k.c2, k.pat, sz); }
    if (type === 'badge') return badgeSvg(id, S.club.c1, S.club.c2, sz);
    if (type === 'pat') return kitSvg(S.club.c1, S.club.c2, id, sz);
    return '<div style="width:' + sz * .8 + 'px;height:' + sz * .8 + 'px;border-radius:50%;background:' + id + ';border:2px solid #fff6"></div>';
  }

  // ---------- XP A LEVELY ----------
  const MAXLV = 70;
  function xpNeed(l) { return Math.round(300 * Math.pow(1.085, l - 1)); }
  function lvlOf(xp) {
    let l = 1, x = xp;
    while (l < MAXLV && x >= xpNeed(l)) { x -= xpNeed(l); l++; }
    return { l: l, cur: l >= MAXLV ? 0 : x, need: l >= MAXLV ? 0 : xpNeed(l) };
  }
  function lvPack(l) {
    return l < 5 ? 'silver' : l < 10 ? 'gold' : l < 15 ? 'goldP' : l < 20 ? 'goldR' : l < 25 ? 'goldJP' : l < 30 ? 'pick84' : l < 35 ? 'pick86' : l < 40 ? 'pick87' : l < 45 ? 'pick88' : l < 50 ? 'pick89' : 'pick90';
  }
  function levelReward(l) {
    const rw = { coins: 200 + l * 90 };
    if (l % 2 === 1) rw.packs = [lvPack(l)];
    if (l % 5 === 0) { rw.pts = 20 + l * 2; rw.packs = (rw.packs || []).concat([lvPack(Math.min(MAXLV, l + 6))]); }
    const it = [];
    if (l % 3 === 0) it.push('kit');
    if (l % 4 === 0) it.push('badge');
    if (l % 6 === 2) it.push('pat');
    if (l % 7 === 1) it.push('col');
    if (it.length) rw.items = it;
    return rw;
  }
  // balíčky sa odomykajú podľa ceny
  const LV_STEPS = [[1500, 1], [3500, 3], [8000, 6], [16000, 10], [30000, 15], [55000, 20], [90000, 26], [150000, 32], [300000, 38], [1e12, 44]];
  function lvForCost(c) { for (let i = 0; i < LV_STEPS.length; i++) if (c <= LV_STEPS[i][0]) return LV_STEPS[i][1]; return 44; }

  // ------------------------------------------------------------------
  //  STAV A ULOŽENIE
  // ------------------------------------------------------------------
  function freshState() {
    return {
      v: 1, coins: 6000, pts: 50, uid: 1, started: Date.now(),
      club: { name: 'Môj klub FC', badge: 0, c1: '#e63946', c2: '#ffffff', pat: 0, kit: '' },
      cards: [], form: '4-3-3', lineup: [], bench: [], inbox: [], pick: null,
      mk: { day: 0, mod: {}, spec: [] },
      sbc: { done: {}, dk: 0, wk: 0 },
      div: { lvl: 10, g: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, seasons: 0, best: 10, hist: [] },
      draft: null,
      st: { played: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, packs: 0, sold: 0, bought: 0, sbc: 0, drafts: 0, dbest: 0, earned: 0, spent: 0 },
      obj: { dk: 0, p: {}, cl: {}, ms: {} },
      xp: 0, xpv: 2, dxp: { d: '', n: 0 }, inv: null, teams: [], tm: 0, tl: [], tlid: 0, ev: { id: -1, p: {}, cl: {} }, sp: { s: -1, pts: 0, cl: {} }, pity: { n: 0 }, tour: null, tstat: { played: 0, won: 0, best: 0 },
      seed: Math.floor(Math.random() * 1e6)
    };
  }
  function persist() { try { if (typeof saveActiveTeam === 'function') saveActiveTeam(); localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  function loadState() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const o = JSON.parse(raw);
      if (!o || o.v !== 1 || !Array.isArray(o.cards)) return null;
      const xpOld = o.xpv == null;
      const f = freshState();
      Object.keys(f).forEach(function (k) {
        if (o[k] == null) o[k] = f[k];
        else if (f[k] && typeof f[k] === 'object' && !Array.isArray(f[k])) o[k] = Object.assign({}, f[k], o[k]);
      });
      if (o.draft && o.draft.v2 == null && (o.draft.stage === 'form' || o.draft.stage === 'pick')) { o.coins = (Number(o.coins) || 0) + 10000; o.draft = null; }
      if (xpOld) { o.xp = Math.round((Number(o.xp) || 0) * 0.3); o.xpv = 2; }
      o.cards = o.cards.filter(function (c) { return c && DB.byId[c.p]; });
      if (!o.inv) {
        o.inv = { kits: [], badges: [0, 2, 4, 8], pats: [0, 1, 2], cols: COLORS.slice(0, 8) };
        const old = o.club || {};
        if (old.badge != null && o.inv.badges.indexOf(old.badge) < 0) o.inv.badges.push(old.badge);
        if (old.pat != null && o.inv.pats.indexOf(old.pat) < 0) o.inv.pats.push(old.pat);
        if (old.c1 && o.inv.cols.indexOf(old.c1) < 0) o.inv.cols.push(old.c1);
        if (old.c2 && o.inv.cols.indexOf(old.c2) < 0) o.inv.cols.push(old.c2);
        o.inv.badges = o.inv.badges.concat([1, 3, 5, 6, 7, 9].filter(function (x) { return o.inv.badges.indexOf(x) < 0; }));
        const r = sr('kits|' + (o.seed || 1)); const cl = kitClubs(); for (let i = 0; i < 4 && cl.length; i++) { const k = cl[Math.floor(r() * cl.length)]; if (o.inv.kits.indexOf(k) < 0) o.inv.kits.push(k); }
      }
      if (!Array.isArray(o.teams)) o.teams = [];
      if (!o.teams.length) o.teams = [{ n: 'Hlavný tím', form: o.form, lineup: (o.lineup || []).slice(), bench: (o.bench || []).slice() }];
      if (o.tm == null || !o.teams[o.tm]) o.tm = 0;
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
    (S.teams || []).forEach(function (t) { if (t.lineup) t.lineup = t.lineup.map(function (u) { return m[u] ? 0 : u; }); if (t.bench) t.bench = t.bench.map(function (u) { return m[u] ? 0 : u; }); });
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
    applyPity(d, cards);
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
  //  PREDAJ NA TRHU (transfer zoznam) A RÝCHLY PREDAJ
  // ------------------------------------------------------------------
  const QUICK_RATE = 0.6;
  const TL_FEE = 0.05;
  function quickValue(c) { return Math.max(60, Math.floor(cardPrice(c) * QUICK_RATE)); }
  function priceRange(c) {
    const base = cardPrice(c);
    const mn = Math.max(100, roundNice(base * 0.85));
    const mx = Math.max(mn + 50, roundNice(base * 1.25));
    return { base: base, min: mn, max: mx };
  }
  function trendOf(c) {
    const m = (S.mk && S.mk.mod[c.p]) || 1;
    return m > 1.02 ? 1 : (m < 0.98 ? -1 : 0);
  }
  function sellRatio(price, base) { return base > 0 ? price / base : 1; }
  // odhad času predaja v sekundách (min, max) podľa pomeru ceny k trhovej cene
  function sellEstimate(price, base) {
    const r = sellRatio(price, base);
    const k = clamp((r - 0.85) / 0.40, 0, 1);
    const mean = 40 + k * 140;
    return { lo: Math.max(30, Math.round(mean * 0.75)), hi: Math.min(210, Math.round(mean * 1.25)), mean: mean, risk: r > 1.12 ? clamp((r - 1.12) * 2.2, 0, 0.3) : 0 };
  }
  function fmtDur(s) {
    s = Math.max(0, Math.round(s));
    const m = Math.floor(s / 60), x = s % 60;
    return m ? m + ':' + (x < 10 ? '0' : '') + x : x + ' s';
  }
  function tlSlots() { const l = lvlOf(S.xp).l; return l < 5 ? 0 : clamp(3 + Math.floor((l - 5) / 5), 3, 15); }
  function tlActive() { return (S.tl || []).filter(function (x) { return x.st === 'act'; }).length; }
  function tlDoneN() { return (S.tl || []).filter(function (x) { return x.st !== 'act'; }).length; }
  function tlList(u, price) {
    S.tl = S.tl || [];
    const c = cardByU(u); if (!c) return 'Karta sa nenašla.';
    if (S.tl.length >= tlSlots()) return 'Všetky miesta na predaj sú obsadené (' + tlSlots() + '). Viac sa odomkne s levelom.';
    const rg = priceRange(c);
    price = Math.round(price);
    if (!isFinite(price) || price < rg.min || price > rg.max) return 'Cena musí byť v rozpätí ' + fc(rg.min) + ' – ' + fc(rg.max) + '.';
    const est = sellEstimate(price, rg.base);
    const dur = Math.round((est.lo + Math.random() * (est.hi - est.lo)) * 1000);
    const res = Math.random() < est.risk ? 'exp' : 'sell';
    const card = { p: c.p, r: c.r, o: c.o };
    S.tl.push({ id: (S.tlid = (S.tlid || 0) + 1), card: card, price: price, base: rg.base, t0: Date.now(), dur: dur, res: res, st: 'act' });
    removeCards([u]);
    fixLineup();
    return null;
  }
  function tlTick() {
    if (!S || !S.tl || !S.tl.length) return 0;
    const now = Date.now();
    let ch = 0;
    S.tl.forEach(function (x) {
      if (x.st === 'act' && now >= x.t0 + x.dur) { x.st = x.res === 'sell' ? 'sold' : 'exp'; ch++; }
    });
    if (ch) persist();
    return ch;
  }
  function tlClaim(id) {
    const i = (S.tl || []).findIndex(function (x) { return x.id === id; });
    if (i < 0) return 0;
    const x = S.tl[i];
    if (x.st === 'sold') {
      const net = Math.floor(x.price * (1 - TL_FEE));
      addCoins(net); S.st.sold++; objAdd('sell', 1); spAdd(5); nudge(x.card.p, -0.004);
      S.tl.splice(i, 1);
      return net;
    }
    if (x.st === 'exp' || x.st === 'act') { addCard(x.card); S.tl.splice(i, 1); return -1; }
    return 0;
  }
  function tlClaimAll() {
    let sum = 0, back = 0;
    (S.tl || []).slice().forEach(function (x) {
      if (x.st === 'sold') sum += tlClaim(x.id);
      else if (x.st === 'exp') { tlClaim(x.id); back++; }
    });
    return { coins: sum, back: back };
  }
  function tlBadge() { return S && S.tl ? tlDoneN() : 0; }

  // ------------------------------------------------------------------
  //  ZOSTAVA, AUTO-VÝBER
  // ------------------------------------------------------------------
  function lineupCards() { return slotsOf(S.form).map(function (s, i) { return S.lineup[i] ? cardByU(S.lineup[i]) : null; }); }
  function teamInfo(cards, slots, coach) {
    const ch = chemCalc(cards, slots, false, coach);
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
    // denné (každý deň sa vyberie 5 z týchto)
    { id: 'd_win3', sc: 'd', t: 'win', n: 3, x: 'Vyhraj 3 zápasy', rw: { coins: 1000 } },
    { id: 'd_win6', sc: 'd', t: 'win', n: 6, x: 'Vyhraj 6 zápasov', rw: { coins: 1600, packs: ['bronze'] } },
    { id: 'd_goal8', sc: 'd', t: 'goal', n: 8, x: 'Streľ 8 gólov', rw: { coins: 800, packs: ['bronze'] } },
    { id: 'd_goal16', sc: 'd', t: 'goal', n: 16, x: 'Streľ 16 gólov', rw: { packs: ['silver'] } },
    { id: 'd_open2', sc: 'd', t: 'open', n: 2, x: 'Otvor 2 balíčky', rw: { coins: 600 } },
    { id: 'd_open5', sc: 'd', t: 'open', n: 5, x: 'Otvor 5 balíčkov', rw: { packs: ['silver'], coins: 400 } },
    { id: 'd_play5', sc: 'd', t: 'play', n: 5, x: 'Zahraj 5 zápasov', rw: { packs: ['silver'] } },
    { id: 'd_play12', sc: 'd', t: 'play', n: 12, x: 'Zahraj 12 zápasov', rw: { packs: ['silverP'] } },
    { id: 'd_sbc1', sc: 'd', t: 'sbc', n: 1, x: 'Splň 1 SBC', rw: { coins: 1200 } },
    { id: 'd_sell3', sc: 'd', t: 'sell', n: 3, x: 'Predaj 3 karty', rw: { coins: 600 } },
    { id: 'd_buy1', sc: 'd', t: 'buy', n: 1, x: 'Kúp 1 hráča na trhu', rw: { coins: 500 } },
    { id: 'd_dwin1', sc: 'd', t: 'dwin', n: 1, x: 'Vyhraj zápas v drafte', rw: { packs: ['goldP'] } },
    // týždenné
    { id: 'w_win20', sc: 'w', t: 'win', n: 20, x: 'Vyhraj 20 zápasov', rw: { coins: 6000, packs: ['goldP'] } },
    { id: 'w_goal50', sc: 'w', t: 'goal', n: 50, x: 'Streľ 50 gólov', rw: { packs: ['goldR'] } },
    { id: 'w_open12', sc: 'w', t: 'open', n: 12, x: 'Otvor 12 balíčkov', rw: { coins: 5000 } },
    { id: 'w_sbc4', sc: 'w', t: 'sbc', n: 4, x: 'Splň 4 SBC', rw: { packs: ['pick84'] } },
    { id: 'w_play40', sc: 'w', t: 'play', n: 40, x: 'Zahraj 40 zápasov', rw: { pts: 30, coins: 3000 } },
    { id: 'w_sell10', sc: 'w', t: 'sell', n: 10, x: 'Predaj 10 kariet', rw: { coins: 3000 } },
    { id: 'w_buy5', sc: 'w', t: 'buy', n: 5, x: 'Kúp 5 hráčov na trhu', rw: { coins: 3000, packs: ['goldP'] } },
    // míľniky
    { id: 'm_w10', sc: 'm', t: 'win', n: 10, x: 'Vyhraj 10 zápasov', rw: { coins: 5000, pts: 20 } },
    { id: 'm_w50', sc: 'm', t: 'win', n: 50, x: 'Vyhraj 50 zápasov', rw: { packs: ['goldJP'], pts: 50 } },
    { id: 'm_w150', sc: 'm', t: 'win', n: 150, x: 'Vyhraj 150 zápasov', rw: { packs: ['pick85'], pts: 100 } },
    { id: 'm_w300', sc: 'm', t: 'win', n: 300, x: 'Vyhraj 300 zápasov', rw: { packs: ['pick87'], pts: 150 } },
    { id: 'm_w600', sc: 'm', t: 'win', n: 600, x: 'Vyhraj 600 zápasov', rw: { packs: ['pick89'], pts: 250 } },
    { id: 'm_w1000', sc: 'm', t: 'win', n: 1000, x: 'Vyhraj 1000 zápasov', rw: { packs: ['pickPicon'], pts: 500 } },
    { id: 'm_g100', sc: 'm', t: 'goal', n: 100, x: 'Streľ 100 gólov', rw: { packs: ['goldR'] } },
    { id: 'm_g400', sc: 'm', t: 'goal', n: 400, x: 'Streľ 400 gólov', rw: { packs: ['pick86'] } },
    { id: 'm_g1000', sc: 'm', t: 'goal', n: 1000, x: 'Streľ 1000 gólov', rw: { packs: ['pick88'], pts: 120 } },
    { id: 'm_prom', sc: 'm', t: 'promo', n: 1, x: 'Postúp do vyššej divízie', rw: { packs: ['goldR'], pts: 30 } },
    { id: 'm_prom5', sc: 'm', t: 'promo', n: 5, x: 'Postúp 5-krát', rw: { packs: ['pick86'], pts: 80 } },
    { id: 'm_prom10', sc: 'm', t: 'promo', n: 10, x: 'Postúp 10-krát', rw: { packs: ['pick88'], pts: 150 } },
    { id: 'm_sbc5', sc: 'm', t: 'sbc', n: 5, x: 'Splň 5 SBC', rw: { packs: ['goldP'] } },
    { id: 'm_sbc25', sc: 'm', t: 'sbc', n: 25, x: 'Splň 25 SBC', rw: { packs: ['pick87'] } },
    { id: 'm_sbc80', sc: 'm', t: 'sbc', n: 80, x: 'Splň 80 SBC', rw: { packs: ['pick89'], pts: 150 } },
    { id: 'm_open25', sc: 'm', t: 'open', n: 25, x: 'Otvor 25 balíčkov', rw: { coins: 10000 } },
    { id: 'm_open100', sc: 'm', t: 'open', n: 100, x: 'Otvor 100 balíčkov', rw: { coins: 30000, pts: 60 } },
    { id: 'm_open300', sc: 'm', t: 'open', n: 300, x: 'Otvor 300 balíčkov', rw: { packs: ['pick88'], pts: 150 } },
    { id: 'm_sell30', sc: 'm', t: 'sell', n: 30, x: 'Predaj 30 kariet', rw: { coins: 5000 } },
    { id: 'm_sell200', sc: 'm', t: 'sell', n: 200, x: 'Predaj 200 kariet', rw: { coins: 20000 } },
    { id: 'm_buy20', sc: 'm', t: 'buy', n: 20, x: 'Kúp 20 hráčov na trhu', rw: { packs: ['goldJP'] } },
    { id: 'm_buy100', sc: 'm', t: 'buy', n: 100, x: 'Kúp 100 hráčov na trhu', rw: { packs: ['pick87'], pts: 80 } },
    { id: 'm_dwin10', sc: 'm', t: 'dwin', n: 10, x: 'Vyhraj 10 zápasov v drafte', rw: { packs: ['pick85'] } },
    { id: 'm_dwin50', sc: 'm', t: 'dwin', n: 50, x: 'Vyhraj 50 zápasov v drafte', rw: { packs: ['pick88'], pts: 100 } },
    { id: 'm_c85', sc: 'm', t: 'c85', n: 1, x: 'Získaj kartu 85+', rw: { packs: ['gu84_1'], coins: 3000 } },
    { id: 'm_c90', sc: 'm', t: 'c90', n: 1, x: 'Získaj kartu 90+', rw: { packs: ['pick88'], pts: 50 } }
  ];
  function objResets() {
    const dk = dayKey(), wk = weekKey();
    if (S.obj.dk !== dk) { S.obj.dk = dk; S.obj.d = {}; Object.keys(S.obj.cl).forEach(function (k) { if (k.indexOf('d_') === 0) delete S.obj.cl[k]; }); }
    if (S.obj.wk !== wk) { S.obj.wk = wk; S.obj.w = {}; Object.keys(S.obj.cl).forEach(function (k) { if (k.indexOf('w_') === 0) delete S.obj.cl[k]; }); }
  }
  function dailyObj() {
    const pool = OBJ.filter(function (o) { return o.sc === 'd'; });
    const r = sr('dobj|' + dayKey());
    const a = pool.slice(), out = [];
    while (out.length < 5 && a.length) out.push(a.splice(Math.floor(r() * a.length), 1)[0]);
    return out;
  }
  function objActive(sc) { return sc === 'd' ? dailyObj() : OBJ.filter(function (o) { return o.sc === sc; }); }
  function objAdd(t, n) {
    if (!S) return;
    objResets();
    S.obj.d = S.obj.d || {}; S.obj.w = S.obj.w || {};
    S.obj.p[t] = (S.obj.p[t] || 0) + n;
    S.obj.d[t] = (S.obj.d[t] || 0) + n;
    S.obj.w[t] = (S.obj.w[t] || 0) + n;
    evAdd(t, n);
  }
  function objProg(o) {
    objResets();
    return Math.min(o.n, o.sc === 'd' ? (S.obj.d || {})[o.t] || 0 : o.sc === 'w' ? (S.obj.w || {})[o.t] || 0 : S.obj.p[o.t] || 0);
  }
  function giveReward(rw) {
    const out = [];
    if (rw.coins) { const cn = Math.max(1, Math.round(rw.coins * COINK)); addCoins(cn); out.push(fc(cn) + ' coinov'); }
    if (rw.pts) { S.pts += rw.pts; out.push(rw.pts + ' bodov'); }
    (rw.packs || []).forEach(function (id) { if (!PACKBY[id]) id = 'goldJP'; grantPack(id); out.push((PACKBY[id] || { n: id }).n); });
    (rw.items || []).forEach(function (t) { if (S.inv) out.push(giveItem(t).txt); });
    if (rw.xp) { gainXp(rw.xp); out.push(rw.xp + ' XP'); }
    return out.join(', ');
  }
  const COINK = 0.7;
  function gainXp(n) {
    n = Math.round(n); if (!S || n <= 0) return;
    const a = lvlOf(S.xp).l; S.xp += n;
    const b = lvlOf(S.xp).l;
    UI.xpGain = (UI.xpGain || 0) + n;
    for (let l = a + 1; l <= b; l++) {
      const rw = levelReward(l);
      const txt = giveReward(rw);
      (UI.lvQ = UI.lvQ || []).push({ l: l, txt: txt, unl: unlocksAt(l) });
    }
  }
  function claimObj(id) {
    const o = OBJ.filter(function (x) { return x.id === id; })[0];
    if (!o || S.obj.cl[id] || objProg(o) < o.n) return '';
    S.obj.cl[id] = 1;
    gainXp(o.sc === 'd' ? 50 : o.sc === 'w' ? 150 : 300); spAdd(o.sc === 'd' ? 40 : o.sc === 'w' ? 90 : 150);
    return giveReward(o.rw);
  }
  function noteCard(c) { if (c.o >= 85) S.obj.p.c85 = 1; if (c.o >= 90) S.obj.p.c90 = 1; }
  // ------------------------------------------------------------------
  //  ODOMYKANIE LEVELMI
  // ------------------------------------------------------------------
  const UNL = {
    mk: { lv: 3, n: 'Trh – nákup hráčov', ic: '🔍' },
    items: { lv: 4, n: 'Obchod – predmety klubu', ic: '👕' },
    tl: { lv: 5, n: 'Predaj hráčov na trhu', ic: '🏷️' },
    draft: { lv: 6, n: 'Draft', ic: '🎯' },
    sbcW: { lv: 8, n: 'Týždenné SBC', ic: '🧩' },
    cards: { lv: 10, n: 'Obchod – špeciálne karty', ic: '⭐' },
    sbcM: { lv: 20, n: 'Marquee SBC', ic: '💎' }
  };
  const TEAM_LV = [1, 8, 14, 22, 32, 42];
  const FORM_LV = { '4-3-3': 1, '4-4-2': 1, '4-2-3-1': 5, '4-1-4-1': 8, '4-3-2-1': 12, '4-2-2-2': 16, '3-4-3': 20, '3-5-2': 25, '5-3-2': 30, '5-2-3': 35, '4-5-1': 40, '4-1-2-1-2': 45 };
  function myLv() { return S ? lvlOf(S.xp).l : 1; }
  function unlocked(k) { return myLv() >= UNL[k].lv; }
  function teamLimit() { const l = myLv(); let n = 0; TEAM_LV.forEach(function (x) { if (l >= x) n++; }); return n; }
  function formLv(f) { return FORM_LV[f] || 1; }
  function formOpen(f) { return myLv() >= formLv(f) || f === S.form; }
  function sbcCatLv(cat) { return cat === 'Týždenné' ? UNL.sbcW.lv : cat === 'Marquee' ? UNL.sbcM.lv : cat === 'Udalosť' ? 8 : cat === 'Showdown' ? 6 : 1; }
  function lockBox(name, lv, ic) {
    const need = lv - myLv();
    return '<div class="u9-box lock" style="text-align:center"><div style="font-size:42px">🔒</div><h3 style="margin:6px 0">' + esc(name) + '</h3><div class="dim">Odomkne sa na leveli <b style="color:#ffd76a">' + lv + '</b>' + (need > 0 ? ' (ešte ' + need + ' ' + (need === 1 ? 'level' : need < 5 ? 'levely' : 'levelov') + ')' : '') + '.</div>' +
      '<div class="row" style="justify-content:center;margin-top:10px"><button onclick="FM9a(\'tab\',\'club\');FM9a(\'sub\',\'club\',\'levels\')">Zobraziť levely</button></div></div>';
  }
  function allUnlocks() {
    const out = [];
    Object.keys(UNL).forEach(function (k) { out.push({ lv: UNL[k].lv, n: UNL[k].n, ic: UNL[k].ic }); });
    TEAM_LV.forEach(function (l, i) { if (i > 0) out.push({ lv: l, n: 'Tím č. ' + (i + 1) + ' (správa tímov)', ic: '👥' }); });
    Object.keys(FORM_LV).forEach(function (f) { if (FORM_LV[f] > 1) out.push({ lv: FORM_LV[f], n: 'Formácia ' + f, ic: '📐' }); });
    if (typeof TOURS !== 'undefined') TOURS.forEach(function (t) { out.push({ lv: t.lv, n: t.n, ic: t.ic || '🏆' }); });
    LV_STEPS.forEach(function (x, i) { out.push({ lv: x[1], n: 'Balíčky ' + (i ? 'do ' + fc(x[0]) : 'do ' + fc(x[0])) + ' 🪙', ic: '📦' }); });
    out.sort(function (a, b) { return a.lv - b.lv; });
    return out;
  }
  function unlocksAt(l) { return allUnlocks().filter(function (x) { return x.lv === l && l > 1; }); }

  // ------------------------------------------------------------------
  //  DIVÍZIE
  // ------------------------------------------------------------------
  function divInfo(l) {
    const gm = l === 1 ? 20 : 15 + Math.floor((10 - l) / 2);
    return { g: gm, w: Math.ceil(gm * 0.7), base: 50 + (10 - l) * 4.9, win: Math.round((500 + (10 - l) * 130) * 0.6) };
  }
  const DIVPACK = { 10: 'silver', 9: 'goldP', 8: 'goldR', 7: 'goldJP', 6: 'pick83', 5: 'pick84', 4: 'pick85', 3: 'pick86', 2: 'pick87', 1: 'pick88' };
  function divOpp() {
    const d = S.div, i = divInfo(d.lvl);
    const prog = d.g / i.g;
    const boss = Math.random() < 0.22 ? ri(4, 8) : 0;
    const rating = Math.round(i.base + prog * 2 + (Math.random() - 0.4) * 6 + boss);
    const o = oppTeam(clamp(rating, 45, 95), clamp(ri(40, 100) + (boss ? 10 : 0), 0, 100), Math.random, 0);
    o.boss = boss > 0;
    return o;
  }
  function applyDivResult(res) {
    const d = S.div, i = divInfo(d.lvl);
    const my = res.ga, op = res.gb;
    d.g++; d.gf += my; d.ga += op;
    let coins = 0;
    if (my > op) { d.w++; coins = i.win; }
    else if (my === op) { d.d++; coins = Math.round(i.win / 3); }
    else { d.l++; coins = Math.round(i.win / 6); }
    coins += my * 12;
    addCoins(coins);
    recordStats(res, 'div');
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
      gainXp(end === 'up' ? 350 : end === 'stay' ? 100 : 30);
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
  const XPM = { div: 1, dr: 1.3, tr: 1.7, fr: 0.4 };
  // denný limit rýchleho levelovania: prvých 15 zápasov plný XP, potom výrazne menej
  function localDay() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function dailyXpMul(kind) {
    if (kind === 'fr') return 1;
    const k = localDay();
    if (!S.dxp || S.dxp.d !== k) S.dxp = { d: k, n: 0 };
    const n = S.dxp.n++;
    return n < 15 ? 1 : n < 40 ? 0.45 : 0.15;
  }
  function dailyXpLeft() { const k = localDay(); const n = S.dxp && S.dxp.d === k ? S.dxp.n : 0; return Math.max(0, 15 - n); }
  function recordStats(res, kind) {
    const my = res.ga, op = res.gb;
    { const w = res.win === 'a', dr = res.win === null; gainXp(((w ? 80 : dr ? 35 : 15) + my * 4) * (XPM[kind || 'div'] || 1) * dailyXpMul(kind)); }
    S.st.played++; S.st.gf += my; S.st.ga += op;
    const won = res.win === 'a';
    if (my > op || (my === op && res.win === 'a')) { S.st.w++; objAdd('win', 1); }
    else if (my === op) S.st.d++; else S.st.l++;
    objAdd('play', 1); objAdd('goal', my); spAdd(10 + (my > op ? 15 : my === op ? 5 : 0));
    marketDrift();
    return won;
  }

  // ------------------------------------------------------------------
  //  PRIATEĽSKÝ ZÁPAS
  // ------------------------------------------------------------------
  const FRIEND = [{ k: 'easy', n: 'Ľahký', add: -8, rw: 150 }, { k: 'norm', n: 'Vyrovnaný', add: 0, rw: 270 }, { k: 'hard', n: 'Ťažký', add: 6, rw: 480 }, { k: 'elite', n: 'Elitný', add: 12, rw: 840 }];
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
  function draftTeamInfo() { return teamInfo(S.draft.picks.slice(), slotsOf(S.draft.form), S.draft.coach || null); }
  function draftOppFor(i) { return oppTeam(Math.round(75 + i * 1.7 + (Math.random() - 0.5) * 2), ri(60, 100), Math.random, 0); }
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
    recordStats(res, 'dr');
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
      case 'maxrat': return 'Rating tímu: max. ' + r[1];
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
        case 'maxrat': ok = rating <= r[1]; cur = String(rating); break;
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
  //  TURNAJE
  // ------------------------------------------------------------------
  const TOURS = [
    { id: 't1', n: 'Bronzový pohár', ic: '🥉', lv: 3, cost: 2000, pts: 0, rounds: 4, o0: 58, o1: 67, max: 0, chem: 0, desc: 'Vyraďovačka pre začiatočníkov.',
      rw: [{ coins: 300 }, { coins: 1000 }, { coins: 2200, packs: ['silver'] }, { coins: 3800, packs: ['gold'] }, { coins: 7000, packs: ['goldP'], items: ['kit'] }] },
    { id: 't2', n: 'Víkendový pohár', ic: '🥈', lv: 8, cost: 6000, pts: 0, rounds: 5, o0: 66, o1: 77, max: 0, chem: 0, desc: 'Päť kôl so stúpajúcou obtiažnosťou.',
      rw: [{ coins: 800 }, { coins: 2000 }, { coins: 4200, packs: ['gold'] }, { coins: 7000, packs: ['goldR'] }, { coins: 11500, packs: ['goldJP'] }, { coins: 20000, packs: ['pick84'], pts: 20, items: ['badge'] }] },
    { id: 't3', n: 'Pohár outsiderov', ic: '🐺', lv: 10, cost: 5000, pts: 0, rounds: 5, o0: 62, o1: 73, max: 72, chem: 0, desc: 'Rating tvojho tímu môže byť max. 72.',
      rw: [{ coins: 700 }, { coins: 1800 }, { coins: 4000, packs: ['gold'] }, { coins: 7500, packs: ['goldR'] }, { coins: 12000, packs: ['pick83'] }, { coins: 22000, packs: ['pick85'], items: ['pat', 'col'] }] },
    { id: 't4', n: 'Elitný turnaj', ic: '🥇', lv: 15, cost: 20000, pts: 0, rounds: 6, o0: 74, o1: 85, max: 0, chem: 0, desc: 'Šesť ťažkých kôl. Silní súperi.',
      rw: [{ coins: 2500 }, { coins: 5500 }, { coins: 10000, packs: ['goldJP'] }, { coins: 17000, packs: ['pick83'] }, { coins: 30000, packs: ['pick85'] }, { coins: 48000, packs: ['pick86'], pts: 40 }, { coins: 90000, packs: ['pick88'], pts: 100, items: ['kit', 'badge'] }] },
    { id: 't5', n: 'Liga majstrov', ic: '🏆', lv: 22, cost: 50000, pts: 400, rounds: 7, o0: 80, o1: 91, max: 0, chem: 50, desc: 'Vyžaduje chémiu tímu aspoň 50 %.',
      rw: [{ coins: 6000 }, { coins: 12000 }, { coins: 22000, packs: ['pick84'] }, { coins: 36000, packs: ['pick85'] }, { coins: 60000, packs: ['pick87'] }, { coins: 95000, packs: ['pick88'], pts: 80 }, { coins: 150000, packs: ['pick89'], pts: 150 }, { coins: 300000, packs: ['pick90'], pts: 300, items: ['kit', 'badge', 'pat'] }] },
    { id: 't6', n: 'Turnaj legiend', ic: '👑', lv: 30, cost: 120000, pts: 900, rounds: 8, o0: 86, o1: 96, max: 0, chem: 60, desc: 'Najťažší turnaj. Chémia aspoň 60 %.',
      rw: [{ coins: 15000 }, { coins: 28000 }, { coins: 45000, packs: ['pick85'] }, { coins: 70000, packs: ['pick87'] }, { coins: 110000, packs: ['pick88'] }, { coins: 170000, packs: ['pick89'], pts: 150 }, { coins: 260000, packs: ['pick90'], pts: 250 }, { coins: 420000, packs: ['pick90', 'pick89'], pts: 400 }, { coins: 800000, packs: ['pick90', 'pick90'], pts: 900, items: ['kit', 'kit', 'badge', 'col'] }] }
  ];
  function tourDef(id) { return TOURS.filter(function (t) { return t.id === id; })[0]; }
  function tourCheck(def) {
    const ti = myTeamInfo();
    if (ti.cards.filter(Boolean).length < 11) return 'Najprv si zostav 11 hráčov.';
    if (def.max && ti.rating > def.max) return 'Rating tímu je ' + ti.rating + ', povolené je max. ' + def.max + '.';
    if (def.chem && ti.ch.pct < def.chem) return 'Chémia tímu je ' + ti.ch.pct + ' %, potrebuješ aspoň ' + def.chem + ' %.';
    return '';
  }
  function tourOpp(def, round) {
    const t = def.rounds > 1 ? round / (def.rounds - 1) : 0;
    const rating = Math.round(def.o0 + (def.o1 - def.o0) * t + (Math.random() - 0.5) * 3 + (round === def.rounds - 1 ? 2 : 0));
    const o = oppTeam(clamp(rating, 45, 97), clamp(Math.round(58 + t * 30 + (Math.random() - 0.5) * 10), 30, 100), Math.random, 0);
    o.round = round;
    return o;
  }
  function tourStart(id, withPts) {
    const def = tourDef(id); if (!def) return 'Neznámy turnaj.';
    if (S.tour) return 'Turnaj už prebieha.';
    if (lvlOf(S.xp).l < def.lv) return 'Odomkne sa na leveli ' + def.lv + '.';
    const e = tourCheck(def); if (e) return e;
    if (withPts) { if (!def.pts) return 'Vstup za body nie je možný.'; if (S.pts < def.pts) return 'Nemáš dosť bodov.'; S.pts -= def.pts; }
    else if (!spendCoins(def.cost)) return 'Nemáš dosť coinov.';
    S.tour = { id: id, stage: 'play', round: 0, wins: 0, opp: tourOpp(def, 0), log: [] };
    S.tstat.played++;
    return '';
  }
  function tourPlay(opp) {
    const ti = myTeamInfo();
    const A = { name: S.club.name, lines: ti.lines, scorers: scorersFromCards(ti) };
    const B = { name: opp.name, lines: opp.lines, scorers: scorersFromOpp(opp) };
    const res = simulate(A, B, { ko: true });
    res.mine = { rating: ti.rating, chem: ti.ch.pct }; res.opp = { rating: opp.rating, chem: opp.chem, form: opp.form };
    return res;
  }
  function tourApply(res) {
    const t = S.tour, def = tourDef(t.id);
    recordStats(res, 'tr');
    const won = res.win === 'a';
    t.log.push({ n: t.opp.name, ga: res.ga, gb: res.gb, pen: res.pen, w: won });
    if (won) { t.wins++; t.round++; gainXp(40 * t.round); S.tstat.best = Math.max(S.tstat.best, t.wins); }
    addCoins(won ? Math.round(def.cost * 0.08) : Math.round(def.cost * 0.03));
    if (!won || t.wins >= def.rounds) { t.stage = 'over'; t.opp = null; if (won) S.tstat.won++; }
    else t.opp = tourOpp(def, t.round);
    return won;
  }
  function tourClaim() {
    const t = S.tour; if (!t || t.stage !== 'over') return '';
    const def = tourDef(t.id);
    const txt = giveReward(def.rw[Math.min(def.rounds, t.wins)]);
    const w = t.wins;
    if (w >= def.rounds) gainXp(def.rounds * 150);
    S.tour = null;
    return (w >= def.rounds ? 'Turnaj vyhraný! ' : w + ' výhier: ') + txt;
  }
  // ------------------------------------------------------------------
  //  DRAFT (nový): formácia → kapitán → 10 hráčov → 4 striedačky → tréner
  // ------------------------------------------------------------------
  const COACHES = [
    ['Pep Guardiola', 'ESP', 'ENG1', 3], ['Mikel Arteta', 'ESP', 'ENG1', 3], ['Arne Slot', 'NED', 'ENG1', 3], ['Enzo Maresca', 'ITA', 'ENG1', 2], ['Unai Emery', 'ESP', 'ENG1', 2], ['Eddie Howe', 'ENG', 'ENG1', 2],
    ['Carlo Ancelotti', 'ITA', 'ESP1', 3], ['Hansi Flick', 'GER', 'ESP1', 3], ['Diego Simeone', 'ARG', 'ESP1', 3], ['Xabi Alonso', 'ESP', 'ESP1', 2], ['Ernesto Valverde', 'ESP', 'ESP1', 2],
    ['Simone Inzaghi', 'ITA', 'ITA1', 3], ['Antonio Conte', 'ITA', 'ITA1', 3], ['Gian Piero Gasperini', 'ITA', 'ITA1', 2], ['Massimiliano Allegri', 'ITA', 'ITA1', 2],
    ['Vincent Kompany', 'BEL', 'GER1', 3], ['Julian Nagelsmann', 'GER', 'GER1', 2], ['Luis Enrique', 'ESP', 'FRA1', 3], ['Roberto De Zerbi', 'ITA', 'FRA1', 2], ['Ruben Amorim', 'POR', 'POR1', 2],
    ['Thomas Tuchel', 'GER', null, 3], ['Didier Deschamps', 'FRA', null, 3], ['Lionel Scaloni', 'ARG', null, 3], ['Roberto Martinez', 'ESP', null, 2], ['Luciano Spalletti', 'ITA', null, 2], ['Ronald Koeman', 'NED', null, 2], ['Gareth Southgate', 'ENG', null, 2],
    ['Julen Lopetegui', 'ESP', 'ENG1', 1], ['Marco Silva', 'POR', 'ENG1', 1], ['Thomas Frank', 'DEN', 'ENG1', 1], ['Oliver Glasner', 'AUT', 'ENG1', 1], ['Edin Terzic', 'GER', 'GER1', 1], ['Ange Postecoglou', 'AUS', null, 1], ['Sebastian Hoeness', 'GER', 'GER1', 1]
  ];
  const DR_STEPS = 15; // 1 kapitán + 10 hráčov + 4 striedačky
  const BENCH_POS = [['GK'], ['CB', 'LB', 'RB'], ['CM', 'CDM', 'CAM'], ['ST', 'LW', 'RW']];
  function coachText(c) {
    const a = [];
    if (c.lg) a.push('+1 chémia hráčom z ligy ' + (LGBY[c.lg] ? LGBY[c.lg].n : c.lg));
    if (c.nat) a.push('+1 chémia hráčom z krajiny ' + (NATN[c.nat] || c.nat));
    return a.join(' • ');
  }
  function draftStart(withPts) {
    if (S.draft) return 'Draft už prebieha.';
    if (!unlocked('draft')) return 'Draft sa odomkne na leveli ' + UNL.draft.lv + '.';
    if (withPts) { if (S.pts < DRAFT_PTS) return 'Nemáš dosť bodov.'; S.pts -= DRAFT_PTS; }
    else if (!spendCoins(DRAFT_COST)) return 'Nemáš dosť coinov.';
    const forms = []; const ks = FORM_KEYS.slice();
    while (forms.length < 4) forms.push(ks.splice(Math.floor(Math.random() * ks.length), 1)[0]);
    S.draft = { v2: 1, stage: 'form', forms: forms, form: '', picks: [], bench: [], order: [], step: 0, cands: [], coaches: [], coach: null, cur: -1, wins: 0, opp: null, log: [], last: null };
    S.st.drafts++;
    UI.drSel = -1;
    return '';
  }
  function draftChoose(form) {
    const d = S.draft; if (!d || d.stage !== 'form') return;
    d.form = form; d.picks = Array(11).fill(null); d.bench = [null, null, null, null]; d.step = 0; d.stage = 'pick';
    d.order = [];
    draftCands();
  }
  function draftPosFor(d) {
    const slots = slotsOf(d.form);
    if (d.step === 0) return null;
    if (d.step <= 10) return slots[d.order[d.step - 1]];
    const g = BENCH_POS[d.step - 11];
    return g[Math.floor(Math.random() * g.length)];
  }
  function draftCurSlot(d) { return d.step >= 1 && d.step <= 10 ? d.order[d.step - 1] : -1; }
  function draftRoll(step) {
    const q = Math.random();
    const bn = step >= 11 ? 4 : 0;
    let lo, hi;
    if (q < 0.5) { lo = 77; hi = 85; } else if (q < 0.82) { lo = 82; hi = 88; } else if (q < 0.95) { lo = 86; hi = 91; } else { lo = 89; hi = 94; }
    if (step === 0) { lo += 2; hi += 1; }
    return [lo - bn, hi - bn];
  }
  function draftOne(d, slot, rng, forceHigh) {
    const rr = draftRoll(d.step);
    let lo = rr[0], hi = rr[1];
    if (forceHigh) { lo = 86; hi = 92; }
    if (!forceHigh && Math.random() < 0.12) {
      const c = drawPromo('any', { f: slot ? { pos: slot } : null, min: lo }, Math.random);
      if (c && DB.byId[c.p] && c.o >= lo - 2) return c;
    }
    const p = drawPlayer(lo, hi, 0.05, slot ? { pos: slot } : null, Math.random);
    return mkBase(p, null, Math.random);
  }
  function draftTaken(d, c) {
    return d.picks.some(function (x) { return x && x.p === c.p; }) || d.bench.some(function (x) { return x && x.p === c.p; });
  }
  function draftCands() {
    const d = S.draft;
    const slots = slotsOf(d.form);
    const out = [];
    const ps = [];
    if (d.step === 0) { const all = slots.slice(); while (all.length) ps.push(all.splice(Math.floor(Math.random() * all.length), 1)[0]); }
    let guard = 0;
    while (out.length < 5 && guard++ < 80) {
      const slot = d.step === 0 ? ps[out.length % ps.length] : draftPosFor(d);
      const c = draftOne(d, slot, Math.random, false);
      const p = DB.byId[c.p];
      if (!p || out.some(function (x) { return x.p === c.p; }) || draftTaken(d, c)) continue;
      if (slot && !fitInfo(slot, p).ok) continue;
      out.push(c);
    }
    let g2 = 0;
    while (out.length < 5 && g2++ < 200) {
      const slot = d.step === 0 ? ps[out.length % ps.length] : draftPosFor(d);
      const p = drawPlayer(g2 < 100 ? 70 : 55, 90, 0.1, slot ? { pos: slot } : null, Math.random);
      const c = mkBase(p, null, Math.random);
      if (out.some(function (x) { return x.p === c.p; }) || draftTaken(d, c)) continue;
      if (slot && g2 < 190 && !fitInfo(slot, p).ok) continue;
      out.push(c);
    }
    // aspoň jedna silná karta takmer vždy
    if (Math.max.apply(null, out.map(function (x) { return x.o; })) < (d.step >= 11 ? 80 : 85) && Math.random() < 0.75) {
      let mi = 0; out.forEach(function (x, i) { if (x.o < out[mi].o) mi = i; });
      const slot = d.step === 0 ? ps[0] : draftPosFor(d);
      for (let t = 0; t < 30; t++) {
        const c = draftOne(d, slot, Math.random, true), p = DB.byId[c.p];
        if (p && !draftTaken(d, c) && !out.some(function (x) { return x.p === c.p; }) && (!slot || fitInfo(slot, p).ok)) { out[mi] = c; break; }
      }
    }
    out.sort(function (a, b) { return b.o - a.o; });
    d.cands = out; UI.drSel = -1;
  }
  function captainSlot(d, c) {
    const slots = slotsOf(d.form), p = DB.byId[c.p];
    let best = -1;
    slots.forEach(function (s, i) { if (best < 0 && !d.picks[i] && s === p.pos) best = i; });
    if (best < 0) slots.forEach(function (s, i) { if (best < 0 && !d.picks[i] && fitInfo(s, p).ok) best = i; });
    return best;
  }
  function draftPick(i) {
    const d = S.draft; if (!d || d.stage !== 'pick') return;
    const c = d.cands[i]; if (!c) return;
    if (d.step === 0) {
      const si = captainSlot(d, c);
      if (si < 0) return;
      d.picks[si] = c;
      d.order = []; slotsOf(d.form).forEach(function (s, k) { if (k !== si) d.order.push(k); });
    } else if (d.step <= 10) d.picks[d.order[d.step - 1]] = c;
    else d.bench[d.step - 11] = c;
    d.step++;
    UI.drSel = -1;
    if (d.step >= DR_STEPS) {
      d.stage = 'coach'; d.cands = [];
      const pool = COACHES.slice(), out = [];
      while (out.length < 3 && pool.length) {
        const w = pool.map(function (x) { return x[3] === 3 ? 1 : x[3] === 2 ? 2 : 3; });
        let tot = w.reduce(function (a, b) { return a + b; }, 0), y = Math.random() * tot, k = 0;
        for (; k < pool.length; k++) { y -= w[k]; if (y <= 0) break; }
        k = Math.min(k, pool.length - 1);
        const x = pool.splice(k, 1)[0];
        out.push({ n: x[0], nat: x[1], lg: x[2], t: x[3] });
      }
      d.coaches = out;
    } else draftCands();
  }
  function draftCoach(i) {
    const d = S.draft; if (!d || d.stage !== 'coach') return;
    d.coach = d.coaches[i]; if (!d.coach) return;
    d.stage = 'play'; d.opp = draftOppFor(0);
  }

  // ------------------------------------------------------------------
  //  UI: ZÁKLAD
  // ------------------------------------------------------------------
  const UI = {
    tab: 'team', sub: { team: 'lineup', shop: 'basic', market: '', sbc: 'sbc', play: 'div', club: 'hub' },
    coll: { q: '', lg: '', pos: '', nat: '', rar: '', omin: '', omax: '', pmin: '', pmax: '', sort: 'od', sel: {}, mode: false, page: 0 },
    mk: { q: '', lg: '', pos: '', nat: '', rar: '', club: '', omin: '', omax: '', pmin: '', pmax: '', sort: 'pa', page: 0 },
    promoBand: 'all', picker: null, modal: null, po: null, sbc: null, live: null, shopMsg: ''
  };
  const TABS = [['team', '🏠', 'Tím'], ['shop', '📦', 'Obchod'], ['market', '🔍', 'Trh'], ['sbc', '🧩', 'SBC'], ['play', '⚽', 'Hrať'], ['club', '🏟️', 'Klub']];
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
    '#u9-root .u9-nav{position:fixed;left:0;right:0;bottom:0;z-index:6;background:#0f1a2c;border-top:1px solid #26354d;display:grid;grid-template-columns:repeat(6,1fr)}',
    '#u9-root .u9-nav button{background:none;border-radius:0;font-size:11px;padding:8px 2px;color:#9fb0c9}',
    '#u9-root .sbcslot{width:46px;height:62px;border:2px dashed #3a5070;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#6f86a8;font-size:22px;cursor:pointer}',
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
    const st = document.createElement('style'); st.id = 'u9-style'; st.textContent = CSS + '\n' + CSS2 + '\n' + CSS3; document.head.appendChild(st);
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
    const bx = BOOST[c.r] ? '<div class="bx">⚡</div>' : '';
    return '<div class="u9c ' + (o.sz || 'sm') + (R.sp ? ' sp' : '') + (o.sel ? ' sel' : '') + '" style="--a:' + R.a + ';--b:' + R.b + ';--tx:' + R.tx + ';--ac:' + R.ac + '"' + (o.click ? ' onclick="' + o.click + '"' : '') + '>' +
      '<div class="o">' + c.o + '</div><div class="p">' + (o.pos || p.pos) + '</div><div class="n">' + esc(p.nat) + '</div><div class="l">' + esc(L.s) + '</div>' +
      avatarSvg(c) +
      '<div class="nm">' + esc(shortName(p.name)) + '</div><div class="st">' + stH + '</div><div class="cl">' + esc(p.club) + '</div>' + bx + '</div>';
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
    const lv = lvlOf(S.xp);
    g('u9-top').innerHTML = '<button onclick="FM9a(\'menu\')" style="padding:7px 9px">☰</button>' + badgeSvg(S.club.badge, S.club.c1, S.club.c2, 26) + '<div class="grow" style="overflow:hidden"><div style="font-weight:800;font-size:13px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">' + esc(S.club.name) + '</div><div class="xpb" onclick="FM9a(\'tab\',\'club\');FM9a(\'sub\',\'club\',\'levels\')"><b>Lv ' + lv.l + '</b><span class="xpt"><i style="width:' + (lv.need ? Math.round(lv.cur / lv.need * 100) : 100) + '%"></i></span></div></div><div class="u9-cur" id="u9-coins">🪙 ' + fc(UI.shownCoins != null ? UI.shownCoins : S.coins) + '</div><div class="u9-cur">💎 ' + fc(S.pts) + '</div>';
    tweenCoins();
    g('u9-nav').innerHTML = TABS.map(function (t) {
      const badge = t[0] === 'shop' && S.inbox.length ? ' (' + S.inbox.length + ')' : (t[0] === 'market' && tlBadge() ? ' 🔔' + tlBadge() : '');
      return '<button class="' + (UI.tab === t[0] ? 'on' : '') + '" onclick="FM9a(\'tab\',\'' + t[0] + '\')">' + t[1] + '<br>' + t[2] + badge + '</button>';
    }).join('');
  }
  function subBar(tab, items) {
    return '<div class="u9-sub">' + items.map(function (x) { return '<button class="' + (UI.sub[tab] === x[0] ? 'on' : '') + '" onclick="FM9a(\'sub\',\'' + tab + '\',\'' + x[0] + '\')">' + x[1] + '</button>'; }).join('') + '</div>';
  }
  function render() {
    if (!S || !DB.ready) return;
    tlTick();
    renderTop();
    const m = g('u9-main');
    const keepY = g('u9-root').scrollTop;
    let h = '';
    try {
      if (UI.tab === 'team') h = viewTeam();
      else if (UI.tab === 'shop') h = viewShop();
      else if (UI.tab === 'market') h = viewMarket();
      else if (UI.tab === 'sbc') h = viewSbc();
      else if (UI.tab === 'club') h = viewClub();
      else h = viewPlay();
    } catch (e) { console.error(e); h = '<div class="u9-box bad">Chyba zobrazenia: ' + esc(e.message) + '</div>'; }
    m.innerHTML = h;
    const vk = UI.tab + '|' + (UI.sub[UI.tab] || '');
    if (UI.vk !== vk) { UI.vk = vk; m.classList.remove('anim'); void m.offsetWidth; m.classList.add('anim'); }
    renderModal();
    afterRender();
    g('u9-root').scrollTop = keepY;
  }
  function setModal(html) { UI.modal = html; renderModal(); }
  function renderModal() {
    const el = g('u9-modal'); if (!el) return;
    if (UI.po && g('u9-po')) return;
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
    const sub = UI.sub.team === 'custom' ? 'lineup' : UI.sub.team;
    let h = subBar('team', [['lineup', 'Zostava'], ['coll', 'Zbierka (' + S.cards.length + ')']]);
    if (sub === 'lineup') h += viewLineup();
    else h += viewColl();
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
  //  UPDATE 10: CSS, ANIMÁCIE, IHRISKO (ťahanie kariet), KLUB, TÍMY
  // ------------------------------------------------------------------
  const CSS2 = [
    '@keyframes u9in{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}',
    '@keyframes u9pop{0%{transform:scale(.6);opacity:0}60%{transform:scale(1.12);opacity:1}100%{transform:scale(1)}}',
    '@keyframes u9mpop{from{opacity:0;transform:scale(.92) translateY(12px)}to{opacity:1;transform:none}}',
    '@keyframes u9pulse{0%,100%{box-shadow:0 0 0 0 #34e08a00}50%{box-shadow:0 0 0 6px #34e08a88}}',
    '@keyframes u9pip{0%{transform:scale(2.2);filter:brightness(2)}100%{transform:scale(1)}}',
    '@keyframes u9float{0%,100%{transform:translateY(0) rotate(-1.5deg)}50%{transform:translateY(-12px) rotate(1.5deg)}}',
    '@keyframes u9glow{0%,100%{filter:drop-shadow(0 0 8px var(--g))}50%{filter:drop-shadow(0 0 26px var(--g))}}',
    '@keyframes u9rot{to{transform:rotate(360deg)}}',
    '@keyframes u9part{0%{transform:translate(0,0) scale(1);opacity:1}100%{transform:translate(var(--dx),var(--dy)) scale(0);opacity:0}}',
    '@keyframes u9slam{0%{transform:scale(3) rotate(-8deg);opacity:0}55%{transform:scale(.92) rotate(1deg);opacity:1}75%{transform:scale(1.06)}100%{transform:scale(1)}}',
    '@keyframes u9shk2{0%,100%{transform:translate(0,0)}15%{transform:translate(-7px,4px)}30%{transform:translate(6px,-5px)}45%{transform:translate(-5px,-3px)}60%{transform:translate(4px,5px)}80%{transform:translate(-2px,2px)}}',
    '@keyframes u9streak{0%{transform:translateY(60vh) scaleY(.2);opacity:0}30%{opacity:1}100%{transform:translateY(-10vh) scaleY(1.6);opacity:0}}',
    '@keyframes u9txt{0%{opacity:0;transform:translateY(14px) scale(.8)}20%{opacity:1;transform:none}80%{opacity:1}100%{opacity:0;transform:translateY(-10px)}}',
    '@keyframes u9ring{0%{transform:scale(.2);opacity:.9}100%{transform:scale(3.2);opacity:0}}',
    '@keyframes u9charge{0%{transform:rotate(-2deg) scale(1)}25%{transform:rotate(3deg) scale(1.04)}50%{transform:rotate(-4deg) scale(1.08)}75%{transform:rotate(5deg) scale(1.12)}100%{transform:rotate(-6deg) scale(1.18)}}',
    '@keyframes u9flashw{0%{opacity:0}30%{opacity:1}100%{opacity:0}}',
    '@keyframes u9bar{from{width:0}to{width:var(--w)}}',
    '@keyframes u9lvl{0%{transform:scale(0) rotate(-20deg)}60%{transform:scale(1.25) rotate(4deg)}100%{transform:scale(1)}}',
    '#u9-main.anim>*{animation:u9in .3s ease-out both}',
    '#u9-main.anim>*:nth-child(2){animation-delay:.04s}#u9-main.anim>*:nth-child(3){animation-delay:.08s}#u9-main.anim>*:nth-child(4){animation-delay:.12s}',
    '#u9-root .mbox{animation:u9mpop .25s ease-out}',
    '#u9-root button{transition:transform .08s,filter .15s}#u9-root button:active{transform:scale(.95);filter:brightness(1.15)}',
    '#u9-root .pop{animation:u9pop .45s ease-out}',
    '#u9-root .pips i.chg{animation:u9pip .5s ease-out}',
    '#u9-root .u9-nav{grid-template-columns:repeat(6,1fr)}',
    '#u9-root .xpb{display:flex;align-items:center;gap:6px;margin-top:3px;cursor:pointer}',
    '#u9-root .xpb b{font-size:11px;color:#ffd76a;white-space:nowrap}',
    '#u9-root .xpt{flex:1;height:6px;border-radius:4px;background:#0b1424;overflow:hidden;display:block}',
    '#u9-root .xpt i{display:block;height:100%;background:linear-gradient(90deg,#34e08a,#9cf06b);border-radius:4px;transition:width .6s}',
    '#u9-root .u9c .bx{position:absolute;right:calc(var(--u)*.5);bottom:calc(var(--u)*.35);width:calc(var(--u)*1.4);height:calc(var(--u)*1.4);border-radius:50%;background:#ffd24a;color:#3b2a00;font-size:calc(var(--u)*1);display:flex;align-items:center;justify-content:center;line-height:1}',
    '#u9-root .u9c.xs .bx{bottom:calc(var(--u)*1.6);right:calc(var(--u)*.4)}',
    '#u9-root .u9c.sm .bx{top:calc(var(--u)*.5);bottom:auto;right:calc(var(--u)*.4)}',
    '#u9-root .u9c .im{overflow:visible}',
    // ihrisko
    '#u9-root .pitch2{position:relative;border-radius:14px;padding:10px 2px 6px;margin:8px 0;border:2px solid #5fc08c;background:repeating-linear-gradient(180deg,#1c8050 0,#1c8050 46px,#1a7849 46px,#1a7849 92px)}',
    '#u9-root .pitch2 .pl{position:absolute;inset:0;pointer-events:none;border-radius:12px;overflow:hidden}',
    '#u9-root .pitch2 .prow{position:relative;z-index:1;margin:2px 0 10px}',
    '#u9-root .sl{display:flex;flex-direction:column;align-items:center;min-width:0;cursor:pointer;position:relative;touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;transition:transform .15s}',
    '#u9-root .sl.sel2 .u9c,#u9-root .sl.sel2 .em{filter:brightness(1.25) drop-shadow(0 0 8px #34e08a)}',
    '#u9-root .sl.sel2:before{content:"";position:absolute;inset:-4px;border:2px solid #34e08a;border-radius:12px;animation:u9pulse 1.1s infinite;pointer-events:none}',
    '#u9-root .sl.dt{transform:scale(1.12)}#u9-root .sl.dt:after{content:"";position:absolute;inset:-6px;border:2px dashed #fff;border-radius:12px}',
    '#u9-root .sl .em{width:calc(var(--u)*7.4);height:calc(var(--u)*10.4);border:2px dashed #ffffff77;border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#ffffffbb;font-weight:800;font-size:calc(var(--u)*1.2);background:#0002}',
    '#u9-root .sl.ghosted{opacity:.35}',
    '#u9-root .plab{font-size:9px;font-weight:900;border-radius:5px;padding:1px 5px;margin-top:2px;color:#fff;background:#0008;letter-spacing:.3px}',
    '#u9-root .plab.c0{background:#c62f3b}#u9-root .plab.c1{background:#d9822b}#u9-root .plab.c2{background:#9bb62a}#u9-root .plab.c3{background:#1fa764}',
    '#u9-root .plab.bad{background:#7a1020;outline:1px solid #ff6b7a}',
    '#u9-root .tray{position:sticky;bottom:54px;z-index:4;background:#0c1626f2;border:1px solid #2f4366;border-radius:14px;padding:8px;margin:8px 0;box-shadow:0 -6px 18px #0008;animation:u9in .2s}',
    '#u9-root .trayl{display:flex;gap:8px;overflow-x:auto;padding:4px 2px 6px;-webkit-overflow-scrolling:touch}',
    '#u9-root .trayl .ti{flex:none;display:flex;flex-direction:column;align-items:center;cursor:pointer;touch-action:pan-x}',
    '#u9-root .dndg{position:fixed;z-index:9500;pointer-events:none;transform:translate(-50%,-62%) scale(1.18) rotate(-3deg);filter:drop-shadow(0 12px 14px #000a);opacity:.96}',
    '#u9-root .tile{background:linear-gradient(160deg,#233656,#162238);border:1px solid #33496d;border-radius:16px;padding:14px;min-height:150px;display:flex;flex-direction:column;justify-content:space-between;cursor:pointer;position:relative;overflow:hidden}',
    '#u9-root .tile .ti2{font-size:44px;align-self:flex-end;opacity:.95}',
    '#u9-root .tile b{font-size:15px}',
    '#u9-root .tile .cnt{position:absolute;left:0;bottom:0;background:#1186ff;border-radius:0 12px 0 0;padding:4px 12px;font-size:12px;font-weight:800}',
    '#u9-root .tile:active{transform:scale(.97)}',
    '#u9-root .itg{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}',
    '#u9-root .it{background:#101b30;border:2px solid #26354d;border-radius:12px;padding:6px 2px;text-align:center;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:3px;font-size:10px;color:#cfd9ea;min-width:0}',
    '#u9-root .it span{max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;padding:0 2px}',
    '#u9-root .it.eq{border-color:#34e08a;background:#10301f}',
    '#u9-root .it.lk{opacity:.35;filter:grayscale(1)}',
    '#u9-root .lock{opacity:.5;filter:grayscale(.7)}',
    '#u9-root .lkb{background:#3a2a10;color:#ffd76a;border-radius:7px;padding:2px 7px;font-size:11px;font-weight:800}',
    '#u9-root .lvbar{height:14px;border-radius:8px;background:#0b1424;overflow:hidden;margin:6px 0}',
    '#u9-root .lvbar i{display:block;height:100%;background:linear-gradient(90deg,#34e08a,#ffd76a);border-radius:8px;width:var(--w);animation:u9bar .8s ease-out}',
    '#u9-root .rwl{display:flex;gap:8px;align-items:center;padding:7px 8px;background:#101b30;border-radius:10px;margin-bottom:6px;font-size:12px}',
    '#u9-root .rwl.now{outline:2px solid #34e08a}#u9-root .rwl.done{opacity:.5}',
    '#u9-root .lvc{width:34px;height:34px;border-radius:50%;background:#1a2c4a;display:flex;align-items:center;justify-content:center;font-weight:900;flex:none}',
    '#u9-root .lvu{text-align:center;position:relative;overflow:hidden;padding:18px 6px}',
    '#u9-root .lvu .lvt{font-size:13px;letter-spacing:6px;color:#9fb0c9;font-weight:900}',
    '#u9-root .lvu .lvn{font-size:84px;font-weight:900;line-height:1;background:linear-gradient(#fff3b0,#ffb300);-webkit-background-clip:text;background-clip:text;color:transparent;animation:u9lvl .7s ease-out;filter:drop-shadow(0 0 16px #ffb30088)}',
    '#u9-root .rays{position:absolute;left:50%;top:50%;width:150vmax;height:150vmax;margin:-75vmax 0 0 -75vmax;background:conic-gradient(from 0deg,var(--rc,#ffd76a33) 0 8deg,transparent 8deg 30deg,var(--rc,#ffd76a33) 30deg 38deg,transparent 38deg 60deg,var(--rc,#ffd76a33) 60deg 68deg,transparent 68deg 90deg,var(--rc,#ffd76a33) 90deg 98deg,transparent 98deg 120deg,var(--rc,#ffd76a33) 120deg 128deg,transparent 128deg 150deg,var(--rc,#ffd76a33) 150deg 158deg,transparent 158deg 180deg,var(--rc,#ffd76a33) 180deg 188deg,transparent 188deg 210deg,var(--rc,#ffd76a33) 210deg 218deg,transparent 218deg 240deg,var(--rc,#ffd76a33) 240deg 248deg,transparent 248deg 270deg,var(--rc,#ffd76a33) 270deg 278deg,transparent 278deg 300deg,var(--rc,#ffd76a33) 300deg 308deg,transparent 308deg 330deg,var(--rc,#ffd76a33) 330deg 338deg,transparent 338deg 360deg);animation:u9rot 14s linear infinite;pointer-events:none;-webkit-mask-image:radial-gradient(circle,#000 0,transparent 55%);mask-image:radial-gradient(circle,#000 0,transparent 55%)}',
    '#u9-root .pt{position:absolute;left:50%;top:50%;width:7px;height:7px;border-radius:50%;background:var(--c,#ffd76a);animation:u9part var(--d,1.2s) ease-out forwards;pointer-events:none}',
    '#u9-root .po{position:fixed;inset:0;z-index:9200;background:radial-gradient(circle at 50% 40%,var(--bg,#16233a),transparent 75%),#03060d;display:flex;align-items:center;justify-content:center;overflow:hidden;color:#fff}',
    '#u9-root .po .inner{position:relative;width:100%;max-width:520px;text-align:center;padding:10px;z-index:2}',
    '#u9-root .po.shk{animation:u9shk2 .6s}',
    '#u9-root .pack.big{animation:u9float 2.4s ease-in-out infinite,u9glow 2s infinite;--g:#ffffff}',
    '#u9-root .pack.big.charge{animation:u9charge .14s infinite alternate;filter:drop-shadow(0 0 30px var(--g))}',
    '#u9-root .ringx{position:absolute;left:50%;top:50%;width:160px;height:160px;margin:-80px 0 0 -80px;border-radius:50%;border:3px solid var(--g,#fff);animation:u9ring 1.1s ease-out infinite;pointer-events:none}',
    '#u9-root .wflash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:5;animation:u9flashw .8s ease-out}',
    '#u9-root .streak{position:absolute;left:50%;bottom:0;width:10px;height:70vh;margin-left:-5px;background:linear-gradient(0deg,transparent,var(--g),#fff);filter:blur(1px);animation:u9streak 1s ease-in forwards;border-radius:6px;z-index:1}',
    '#u9-root .rvt{font-size:22px;font-weight:900;letter-spacing:2px;text-transform:uppercase;animation:u9txt var(--t,.9s) ease both;min-height:30px}',
    '#u9-root .slam{animation:u9slam .7s cubic-bezier(.2,.9,.3,1) both}',
    '#u9-root .wo{font-size:12px;letter-spacing:8px;font-weight:900;color:var(--g);text-shadow:0 0 14px var(--g)}',
    '#u9-root .fadein{animation:u9in .4s ease-out both}',
    '#u9-root .chooseg{display:flex;flex-wrap:wrap;justify-content:center;gap:10px}',
    '#u9-root .chooseg .cwrap{animation:u9slam .6s cubic-bezier(.2,.9,.3,1) both}',
    '#u9-root .sumg .cwrap{animation:u9pop .5s ease-out both}',
    '#u9-root .bossb{display:inline-block;background:#7a1020;color:#ffd6dd;border-radius:7px;padding:2px 8px;font-size:11px;font-weight:900;margin-left:6px}',
    '#u9-root .rd{display:inline-flex;width:22px;height:22px;border-radius:50%;background:#1a2c4a;align-items:center;justify-content:center;font-size:11px;font-weight:900;margin:2px}',
    '#u9-root .rd.w{background:#1fa764}#u9-root .rd.l{background:#c62f3b}#u9-root .rd.cur{outline:2px solid #ffd76a}',
    '#u9-root .u9c .st{font-size:calc(var(--u)*.56)}#u9-root .u9c .st span{font-size:.72em}#u9-root .u9c:not(.lg):not(.xl) .st span{display:none}#u9-root .u9c:not(.lg):not(.xl) .st{font-size:calc(var(--u)*.7)}',
    '#u9-root .pack.big{overflow:hidden;border:3px solid #ffffffaa}#u9-root .pack.big:before{content:"";position:absolute;inset:-20%;background:linear-gradient(110deg,transparent 35%,#ffffff66 50%,transparent 65%);animation:u9shine 2.6s infinite}#u9-root .pack.big:after{content:"";position:absolute;left:0;right:0;top:12%;height:8px;background:#ffffff55}',
    '#u9-root .toast{animation:u9in .25s}'
  ].join('\n');

  // ---------- pomocné animačné funkcie ----------
  function partsHtml(n, cols) {
    let h = '';
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = 80 + Math.random() * 190;
      h += '<i class="pt" style="--dx:' + Math.round(Math.cos(a) * d) + 'px;--dy:' + Math.round(Math.sin(a) * d) + 'px;--c:' + cols[i % cols.length] + ';--d:' + (0.8 + Math.random() * 1.1).toFixed(2) + 's;width:' + (4 + Math.round(Math.random() * 6)) + 'px;height:' + (4 + Math.round(Math.random() * 6)) + 'px"></i>';
    }
    return h;
  }
  function tweenCoins() {
    const to = S.coins;
    if (UI.shownCoins == null) { UI.shownCoins = to; return; }
    if (UI.shownCoins === to || UI.twn) return;
    UI.twn = 1;
    const from = UI.shownCoins, t0 = performance.now(), dur = 650;
    (function f(t) {
      const k = Math.min(1, ((t || performance.now()) - t0) / dur);
      UI.shownCoins = Math.round(from + (S.coins - from) * (1 - Math.pow(1 - k, 3)));
      const el = g('u9-coins'); if (el) el.textContent = '🪙 ' + fc(UI.shownCoins);
      if (k < 1) requestAnimationFrame(f);
      else { UI.shownCoins = S.coins; UI.twn = 0; const e2 = g('u9-coins'); if (e2) e2.textContent = '🪙 ' + fc(S.coins); }
    })(t0);
  }
  function tweenNums() {
    const els = document.querySelectorAll('#u9-main [data-from]');
    els.forEach(function (el) {
      const from = Number(el.getAttribute('data-from')), to = Number(el.getAttribute('data-to')), suf = el.getAttribute('data-suf') || '';
      el.removeAttribute('data-from');
      if (from === to || isNaN(from)) return;
      const t0 = performance.now(), dur = 600;
      (function f(t) {
        const k = Math.min(1, ((t || performance.now()) - t0) / dur);
        el.textContent = Math.round(from + (to - from) * k) + suf;
        if (k < 1) requestAnimationFrame(f);
      })(t0);
    });
  }
  function afterRender() {
    tweenNums();
    if (UI.xpGain) { const n = UI.xpGain; UI.xpGain = 0; toast('+' + n + ' XP'); }
    showLevelUps();
  }
  function showLevelUps() {
    if (!UI.lvQ || !UI.lvQ.length || UI.modal || UI.po || UI.live) return;
    const x = UI.lvQ.shift();
    UI.modal = '<div class="lvu"><div class="rays"></div><div style="position:relative"><div class="lvt">NOVÝ LEVEL</div><div class="lvn">' + x.l + '</div>' +
      '<div style="position:absolute;left:50%;top:50%">' + partsHtml(34, ['#ffd76a', '#34e08a', '#4cc3ff', '#ff8ee0', '#fff']) + '</div>' +
      '<div class="price" style="margin:10px 0;font-size:14px">Odmena: ' + esc(x.txt) + '</div>' + ((x.unl && x.unl.length) ? '<div class="u9-box" style="margin:8px 0"><b style="color:#34e08a">🔓 Odomkol si</b>' + x.unl.map(function (u) { return '<div>' + u.ic + ' ' + esc(u.n) + '</div>'; }).join('') + '</div>' : '') + '<div class="dim">Balíčky nájdeš v Obchode → Moje balíčky.</div>' + (UI.lvQ.length ? '<div class="dim">Ďalších úrovní: ' + UI.lvQ.length + '</div>' : '') +
      '<div class="row" style="justify-content:center;margin-top:12px"><button class="pr" onclick="FM9a(\'closeModal\')">Skvelé!</button></div></div></div>';
    renderModal();
  }

  // ------------------------------------------------------------------
  //  IHRISKO + ŤAHANIE
  // ------------------------------------------------------------------
  function getK(k) { const t = k.charAt(0), i = Number(k.slice(2)); return t === 'L' ? S.lineup[i] : t === 'B' ? S.bench[i] : 0; }
  function setK(k, u) { const t = k.charAt(0), i = Number(k.slice(2)); if (t === 'L') S.lineup[i] = u; else if (t === 'B') S.bench[i] = u; }
  function fxSet() { const f = UI.fx || {}; UI.fx = null; return f; }
  function swapK(a, b) {
    if (!a || !b || a === b) return;
    const ua = getK(a), ub = getK(b);
    setK(a, ub); setK(b, ua);
    fixLineup(); persist();
    UI.fx = {}; UI.fx[a] = 1; UI.fx[b] = 1;
  }
  function putCard(k, u) {
    // karta z batohu/zbierky na pozíciu k
    const prev = getK(k);
    const li = S.lineup.indexOf(u), bi = S.bench.indexOf(u);
    if (li >= 0) S.lineup[li] = prev || 0; else if (bi >= 0) S.bench[bi] = prev || 0;
    setK(k, u);
    fixLineup(); persist();
    UI.fx = {}; UI.fx[k] = 1;
  }
  function pitchLines() {
    return '<svg class="pl" viewBox="0 0 100 100" preserveAspectRatio="none"><g fill="none" stroke="#ffffff55" stroke-width=".6" vector-effect="non-scaling-stroke">' +
      '<rect x="3" y="2" width="94" height="96"/><path d="M3 50 H97"/><circle cx="50" cy="50" r="10"/><rect x="27" y="2" width="46" height="14"/><rect x="38" y="2" width="24" height="6"/><rect x="27" y="84" width="46" height="14"/><rect x="38" y="92" width="24" height="6"/></g></svg>';
  }
  function pitchU(rows) {
    const mx = Math.max.apply(null, rows.map(function (r) { return r.length; }));
    const w = Math.min(window.innerWidth || 400, 520) - 30;
    return Math.max(6, Math.min(10.5, Math.floor(w / mx / 7.5 * 10) / 10));
  }
  function slotK(k, ti, i, u, opt) {
    const c = ti.cards[i];
    const sel = UI.sel === k ? ' sel2' : '';
    const fx = opt.fx[k] ? ' pop' : '';
    if (!c) return '<div class="sl' + sel + '" data-k="' + k + '" onclick="FM9a(\'slotTap\',\'' + k + '\')"><div class="em">+<small style="font-size:9px">' + ti.slots[i] + '</small></div></div>';
    const per = ti.ch.per[i];
    const p = DB.byId[c.p];
    const prev = UI.prevChem && UI.prevChem[c.u];
    const chg = prev != null && prev !== per.chem;
    let pips = '<div class="pips">'; for (let q = 0; q < 3; q++) pips += '<i class="' + (q < per.chem ? 'on' + per.chem : '') + (chg ? ' chg' : '') + '"></i>'; pips += '</div>';
    const lab = '<div class="plab ' + (per.ok ? 'c' + per.chem : 'bad') + '">' + ti.slots[i] + (per.bonus ? '+' + per.bonus : '') + (!per.ok ? ' ✖' : '') + '</div>';
    return '<div class="sl' + sel + fx + '" data-k="' + k + '" data-has="1" onclick="FM9a(\'slotTap\',\'' + k + '\')">' + cardHtml(c, { sz: 'xs', pos: ti.slots[i] }) + pips + lab + '</div>';
  }
  function benchK(i) {
    const u = S.bench[i], c = u ? cardByU(u) : null, k = 'B:' + i;
    const sel = UI.sel === k ? ' sel2' : '';
    const fx = (UI.fxNow || {})[k] ? ' pop' : '';
    if (!c) return '<div class="sl' + sel + '" data-k="' + k + '" onclick="FM9a(\'slotTap\',\'' + k + '\')"><div class="em" style="--u:8px">+</div></div>';
    return '<div class="sl' + sel + fx + '" data-k="' + k + '" data-has="1" onclick="FM9a(\'slotTap\',\'' + k + '\')">' + cardHtml(c, { sz: 'xs' }) + '</div>';
  }
  function trayHtml() {
    if (!UI.sel) return '';
    const k = UI.sel;
    const slot = k.charAt(0) === 'L' ? slotsOf(S.form)[Number(k.slice(2))] : null;
    const used = usedSet();
    const cur = getK(k);
    let list = S.cards.filter(function (c) { return !used[c.u] || c.u === cur; });
    list.forEach(function (c) { c._fit = slot ? fitInfo(slot, DB.byId[c.p]) : { ok: true, pen: 0 }; });
    list = list.filter(function (c) { return c.u !== cur; });
    list.sort(function (a, b) { return (b._fit.ok ? 1 : 0) - (a._fit.ok ? 1 : 0) || b.o - a.o; });
    list = list.slice(0, 40);
    return '<div class="tray"><div class="row" style="margin-bottom:4px"><b style="font-size:12px" class="grow">' + (slot ? 'Pozícia ' + slot : 'Striedačka') + ' – ťukni na hráča alebo ho pretiahni</b><button style="padding:4px 9px;font-size:12px" onclick="FM9a(\'trayFind\')">🔍</button>' + (cur ? '<button style="padding:4px 9px;font-size:12px" onclick="FM9a(\'cardInfo\',' + cur + ')">ℹ️ Detail</button><button class="dg" style="padding:4px 9px;font-size:12px" onclick="FM9a(\'trayRemove\')">Do klubu</button>' : '') + '<button style="padding:4px 9px;font-size:12px" onclick="FM9a(\'traySel\')">✕</button></div>' +
      (list.length ? '<div class="trayl">' + list.map(function (c) {
        return '<div class="ti" data-k="C:' + c.u + '" data-has="1" onclick="FM9a(\'trayPick\',' + c.u + ')">' + cardHtml(c, { sz: 'xs' }) + '<div class="plab ' + (c._fit.ok ? 'c3' : 'bad') + '">' + DB.byId[c.p].pos + '</div></div>';
      }).join('') + '</div>' : '<div class="dim">Žiadne voľné karty.</div>') + '</div>';
  }
  function viewLineup() {
    fixLineup();
    const ti = myTeamInfo();
    const rows = FORMS[S.form];
    const u = pitchU(rows);
    const fx = fxSet(); UI.fxNow = fx;
    let idx = 0;
    const rowsHtml = rows.map(function (r) {
      const items = r.map(function () { const i = idx++; return slotK('L:' + i, ti, i, 0, { fx: fx }); });
      return '<div class="prow">' + items.join('') + '</div>';
    });
    const filled = ti.cards.filter(Boolean).length;
    const tot = ti.ch.total;
    const prev = UI.prevStat || { r: ti.rating, t: tot };
    const stars = Math.max(0, Math.min(5, Math.round((ti.rating - 40) / 10)));
    let h = '<div class="u9-box"><div class="row" style="justify-content:space-between"><div><div style="font-weight:900">' + esc(S.teams[S.tm] ? S.teams[S.tm].n : 'Tím') + ' • ' + S.form + '</div><div style="color:#ffd76a;font-size:15px;letter-spacing:2px">' + '★★★★★'.slice(0, stars) + '<span style="color:#33435e">' + '★★★★★'.slice(stars) + '</span></div></div>' +
      '<div style="text-align:right"><div style="font-size:26px;font-weight:900" data-from="' + prev.r + '" data-to="' + (filled ? ti.rating : 0) + '">' + (filled ? ti.rating : '—') + '</div><div class="dim">Rating</div></div>' +
      '<div style="text-align:right"><div style="font-size:26px;font-weight:900"><span data-from="' + prev.t + '" data-to="' + tot + '">' + tot + '</span><small style="font-size:14px;color:#93a4c0">/' + (3 * slotsOf(S.form).length) + '</small></div><div class="dim">Chémia (' + ti.ch.pct + ' %)</div></div></div>' +
      '<div class="row" style="margin-top:8px"><div class="grow"><select onchange="FM9a(\'form\',this.value)">' + FORM_KEYS.map(function (f) { const op = formOpen(f); return '<option value="' + f + '"' + (f === S.form ? ' selected' : '') + (op ? '' : ' disabled') + '>' + (op ? f : '🔒 ' + f + ' (Lv ' + formLv(f) + ')') + '</option>'; }).join('') + '</select></div>' +
      '<button class="pr" onclick="FM9a(\'auto\',\'rating\')">Auto: rating</button><button class="gd" onclick="FM9a(\'auto\',\'chem\')">Auto: chémia</button></div></div>';
    UI.prevStat = { r: filled ? ti.rating : 0, t: tot };
    UI.prevChem = {}; ti.cards.forEach(function (c, i) { if (c) UI.prevChem[c.u] = ti.ch.per[i].chem; });
    h += '<div class="pitch2" style="--u:' + u + 'px">' + pitchLines() + rowsHtml.reverse().join('') + '</div>';
    h += '<div class="dim" style="text-align:center;margin:-2px 0 6px">Ťukni na kartu a potom na inú (výmena), alebo kartu podrž a pretiahni.</div>';
    h += trayHtml();
    h += '<div class="u9-box"><h3>Striedačky</h3><div class="cards" style="--u:8.6px;gap:10px">' + S.bench.map(function (x, i) { return benchK(i); }).join('') + '</div><div class="row" style="margin-top:8px"><button class="dg" onclick="FM9a(\'clearLineup\')">Vyčistiť zostavu</button></div></div>';
    if (!S.cards.length) h += '<div class="u9-box">Zatiaľ nemáš žiadnych hráčov. Otvor balíčky v Obchode.</div>';
    // zhrnutie bonusov
    const bon = [];
    ti.cards.forEach(function (c, i) { if (c && ti.ch.per[i].ok && BOOST[c.r]) bon.push(DB.byId[c.p].name + ' – ' + RAR[c.r].n + ' (' + boostText(c.r).replace('Bonus: ', '') + ')'); });
    if (bon.length) h += '<div class="u9-box"><h4 style="margin-top:0">⚡ Bonusy chémie v zostave</h4>' + bon.map(function (t) { return '<div class="dim">' + esc(t) + '</div>'; }).join('') + '</div>';
    return h;
  }

  // ---- ťahanie ----
  let DND = null;
  function dndInstall() {
    if (window.__u9dnd) return; window.__u9dnd = 1;
    document.addEventListener('pointerdown', dndDown, true);
    document.addEventListener('pointermove', dndMoveE, true);
    document.addEventListener('pointerup', dndUp, true);
    document.addEventListener('pointercancel', dndCancel, true);
    document.addEventListener('touchmove', function (e) { if (DND && DND.on && e.cancelable) e.preventDefault(); }, { passive: false });
    document.addEventListener('contextmenu', function (e) { if (DND && DND.on) e.preventDefault(); }, true);
  }
  function dndDown(e) {
    const root = g('u9-root'); if (!root || !root.contains(e.target)) return;
    if (e.pointerType === 'mouse' && e.button > 0) return;
    const el = e.target.closest ? e.target.closest('[data-k][data-has]') : null;
    if (!el) return;
    DND = { k: el.getAttribute('data-k'), el: el, x: e.clientX, y: e.clientY, on: false, type: e.pointerType, id: e.pointerId, timer: null, ghost: null, tgt: null };
    if (e.pointerType !== 'mouse') DND.timer = setTimeout(function () { if (DND && !DND.on) dndBegin(DND.x, DND.y); }, 230);
  }
  function dndBegin(x, y) {
    if (!DND) return;
    DND.on = true;
    const card = DND.el.querySelector('.u9c');
    const gh = document.createElement('div'); gh.className = 'dndg';
    const cs = card ? getComputedStyle(DND.el.closest('.pitch2') || DND.el) : null;
    gh.style.cssText = '--u:' + (DND.el.closest('.pitch2') ? getComputedStyle(DND.el.closest('.pitch2')).getPropertyValue('--u') : '8.6px') + ';left:' + x + 'px;top:' + y + 'px';
    gh.innerHTML = card ? card.outerHTML : '';
    g('u9-root').appendChild(gh); DND.ghost = gh;
    DND.el.classList.add('ghosted');
  }
  function dndMoveE(e) {
    if (!DND || e.pointerId !== DND.id) return;
    const dx = e.clientX - DND.x, dy = e.clientY - DND.y;
    if (!DND.on) {
      if (Math.hypot(dx, dy) > 7) {
        if (DND.type === 'mouse') dndBegin(e.clientX, e.clientY);
        else { clearTimeout(DND.timer); DND = null; }
      }
      return;
    }
    DND.ghost.style.left = e.clientX + 'px'; DND.ghost.style.top = e.clientY + 'px';
    const t = dndTarget(e.clientX, e.clientY);
    if (DND.tgt !== t) { if (DND.tgt) DND.tgt.classList.remove('dt'); DND.tgt = t; if (t) t.classList.add('dt'); }
    const root = g('u9-root');
    if (e.clientY < 90) root.scrollTop -= 14; else if (e.clientY > (window.innerHeight || 700) - 110) root.scrollTop += 14;
  }
  function dndTarget(x, y) {
    const el = document.elementFromPoint(x, y);
    const t = el && el.closest ? el.closest('.sl[data-k]') : null;
    return t && t !== DND.el ? t : null;
  }
  function dndUp(e) {
    if (!DND || e.pointerId !== DND.id) return;
    clearTimeout(DND.timer);
    const D = DND; DND = null;
    if (!D.on) return;
    UI.noClick = Date.now();
    if (D.ghost && D.ghost.parentNode) D.ghost.parentNode.removeChild(D.ghost);
    D.el.classList.remove('ghosted');
    if (D.tgt) D.tgt.classList.remove('dt');
    const t = dndTarget0(e.clientX, e.clientY, D.el);
    if (t) {
      const to = t.getAttribute('data-k');
      if (D.k.charAt(0) === 'C') putCard(to, Number(D.k.slice(2))); else swapK(D.k, to);
      UI.sel = null; render();
    }
  }
  function dndTarget0(x, y, self) {
    const el = document.elementFromPoint(x, y);
    const t = el && el.closest ? el.closest('.sl[data-k]') : null;
    return t && t !== self ? t : null;
  }
  function dndCancel(e) {
    if (!DND || e.pointerId !== DND.id) return;
    clearTimeout(DND.timer);
    if (DND.on) { if (DND.ghost && DND.ghost.parentNode) DND.ghost.parentNode.removeChild(DND.ghost); DND.el.classList.remove('ghosted'); if (DND.tgt) DND.tgt.classList.remove('dt'); }
    DND = null;
  }
  function slotTap(k) {
    if (UI.noClick && Date.now() - UI.noClick < 400) return;
    if (!UI.sel) { UI.sel = k; render(); return; }
    if (UI.sel === k) { UI.sel = null; render(); return; }
    swapK(UI.sel, k); UI.sel = null; render();
  }

  // ------------------------------------------------------------------
  //  TÍMY (správa týmu)
  // ------------------------------------------------------------------
  function saveActiveTeam() {
    if (!S || !S.teams || !S.teams[S.tm]) return;
    const t = S.teams[S.tm]; t.form = S.form; t.lineup = S.lineup.slice(); t.bench = S.bench.slice();
  }
  function loadTeam(i) {
    const t = S.teams[i]; if (!t) return;
    S.tm = i; S.form = (t.form && FORMS[t.form]) ? t.form : S.form;
    S.lineup = (t.lineup || []).slice(); S.bench = (t.bench || []).slice();
    fixLineup();
  }
  function teamStat(t) {
    const slots = slotsOf(t.form && FORMS[t.form] ? t.form : S.form);
    const cards = slots.map(function (s, i) { const u = (t.lineup || [])[i]; return u ? cardByU(u) : null; });
    const ch = chemCalc(cards, slots, false);
    return { r: teamRating(cards), pct: ch.pct, n: cards.filter(Boolean).length };
  }
  function viewSquads() {
    saveActiveTeam();
    let h = '<div class="row" style="margin-bottom:8px"><button onclick="FM9a(\'sub\',\'club\',\'hub\')">‹ Klub</button><b class="grow">Správa týmu</b><button class="pr" onclick="FM9a(\'teamNew\')">+ Nový tím</button></div>';
    h += '<div class="dim" style="margin-bottom:8px">Tímy: ' + S.teams.length + ' / ' + teamLimit() + ' (ďalšie sa odomykajú levelmi, max 6). Karty môžu byť vo viacerých tímoch. Aktívny tím sa používa v zápasoch.</div><div class="list">';
    S.teams.forEach(function (t, i) {
      const st = teamStat(t);
      h += '<div class="u9-box" style="margin:0;' + (i === S.tm ? 'border-color:#34e08a' : '') + '"><div class="row"><div class="grow"><b>' + esc(t.n) + '</b> ' + (i === S.tm ? '<span class="pill" style="background:#12a95b">aktívny</span>' : '') + '<div class="dim">' + (t.form || S.form) + ' • rating ' + st.r + ' • chémia ' + st.pct + ' % • hráčov ' + st.n + '/11</div></div></div>' +
        '<div class="row" style="margin-top:8px">' + (i === S.tm ? '' : '<button class="pr" onclick="FM9a(\'teamSwitch\',' + i + ')">Aktivovať</button>') + '<button onclick="FM9a(\'teamRename\',' + i + ')">Premenovať</button><button onclick="FM9a(\'teamCopy\',' + i + ')">Kopírovať</button>' + (S.teams.length > 1 ? '<button class="dg" onclick="FM9a(\'teamDel\',' + i + ')">Zmazať</button>' : '') + '</div></div>';
    });
    return h + '</div>';
  }
  const TEAMACT = {
    teamSwitch: function (i) { saveActiveTeam(); loadTeam(i); persist(); UI.sel = null; toast('Aktívny tím: ' + S.teams[i].n); render(); },
    teamNew: function () {
      if (S.teams.length >= teamLimit()) { toast(S.teams.length >= 6 ? 'Maximum je 6 tímov.' : 'Ďalší tím sa odomkne na leveli ' + TEAM_LV[S.teams.length] + '.', 1); return; }
      saveActiveTeam();
      S.teams.push({ n: 'Tím ' + (S.teams.length + 1), form: S.form, lineup: S.lineup.map(function () { return 0; }), bench: S.bench.map(function () { return 0; }) });
      loadTeam(S.teams.length - 1);
      if (S.cards.length) autoLineup('rating');
      persist(); UI.sel = null; toast('Nový tím vytvorený.'); render();
    },
    teamCopy: function (i) {
      if (S.teams.length >= teamLimit()) { toast(S.teams.length >= 6 ? 'Maximum je 6 tímov.' : 'Ďalší tím sa odomkne na leveli ' + TEAM_LV[S.teams.length] + '.', 1); return; }
      saveActiveTeam(); const t = S.teams[i];
      S.teams.push({ n: t.n + ' (kópia)', form: t.form, lineup: (t.lineup || []).slice(), bench: (t.bench || []).slice() });
      persist(); render();
    },
    teamRename: function (i) {
      let v = null; try { v = window.prompt('Názov tímu:', S.teams[i].n); } catch (e) { }
      if (v == null) return; v = String(v).trim().slice(0, 20); if (!v) return;
      S.teams[i].n = v; persist(); render();
    },
    teamDel: function (i) {
      if (S.teams.length <= 1) return;
      if (!confirmBox('Zmazať tím „' + S.teams[i].n + '“? Karty ostanú v klube.')) return;
      saveActiveTeam();
      S.teams.splice(i, 1);
      const na = Math.min(S.tm >= i && S.tm > 0 ? S.tm - (S.tm === i ? 0 : 1) : S.tm, S.teams.length - 1);
      loadTeam(Math.max(0, na)); persist(); render();
    }
  };

  // ------------------------------------------------------------------
  //  KLUB (hub, predmety, úrovne)
  // ------------------------------------------------------------------
  function viewClub() {
    const sub = UI.sub.club;
    if (sub === 'squads') return viewSquads();
    if (sub === 'items') return viewItems();
    if (sub === 'levels') return viewLevels();
    const lv = lvlOf(S.xp);
    const nItems = S.inv.kits.length + S.inv.badges.length + S.inv.pats.length + S.inv.cols.length;
    let h = '<div class="u9-box"><div class="row"><div>' + kitSvg(S.club.c1, S.club.c2, S.club.pat, 54) + '</div><div>' + badgeSvg(S.club.badge, S.club.c1, S.club.c2, 46) + '</div><div class="grow"><b>' + esc(S.club.name) + '</b><div class="dim">Level ' + lv.l + ' • ' + fc(S.cards.length) + ' kariet</div></div></div></div>';
    h += '<div class="grid2">' +
      '<div class="tile" onclick="FM9a(\'sub\',\'club\',\'items\')"><b>Spotrebné predmety</b><div class="ti2">👕</div><div class="cnt">Predmetov: ' + nItems + '</div></div>' +
      '<div class="tile" onclick="FM9a(\'sub\',\'club\',\'squads\')"><b>Správa týmu</b><div class="ti2">📋</div><div class="cnt">Tímov: ' + S.teams.length + '</div></div>' +
      '<div class="tile" onclick="FM9a(\'sub\',\'club\',\'levels\')"><b>Úrovne a odmeny</b><div class="ti2">⭐</div><div class="cnt">Level ' + lv.l + '</div></div>' +
      '<div class="tile" onclick="FM9a(\'tab\',\'team\');FM9a(\'sub\',\'team\',\'coll\')"><b>Zbierka kariet</b><div class="ti2">🃏</div><div class="cnt">Kariet: ' + S.cards.length + '</div></div>' +
      '<div class="tile" onclick="FM9a(\'tab\',\'play\');FM9a(\'sub\',\'play\',\'tour\')"><b>Turnaje</b><div class="ti2">🏆</div></div>' +
      '<div class="tile" onclick="FM9a(\'tab\',\'play\');FM9a(\'sub\',\'play\',\'stats\')"><b>Štatistiky</b><div class="ti2">📊</div></div></div>';
    h += '<div class="row" style="margin-top:12px"><button class="dg" onclick="FM9a(\'reset\')">Začať Ultimate Team odznova</button></div>';
    return h;
  }
  function viewLevels() {
    const lv = lvlOf(S.xp);
    let h = '<div class="row" style="margin-bottom:8px"><button onclick="FM9a(\'sub\',\'club\',\'hub\')">‹ Klub</button><b class="grow">Úrovne a odmeny</b></div>';
    h += '<div class="u9-box" style="text-align:center"><div style="font-size:13px" class="dim">Aktuálny level</div><div style="font-size:48px;font-weight:900;color:#ffd76a">' + lv.l + '</div>' +
      (lv.need ? '<div class="lvbar" style="--w:' + Math.round(lv.cur / lv.need * 100) + '%"><i></i></div><div class="dim">' + fc(lv.cur) + ' / ' + fc(lv.need) + ' XP do levelu ' + (lv.l + 1) + '</div>' : '<div class="ok">Maximálny level!</div>') +
      '<div class="dim" style="margin-top:6px">XP získaš za zápasy, divízie, turnaje, draft, SBC, úlohy a otváranie balíčkov.</div></div>';
    h += '<div class="u9-box dim" style="text-align:center">Plný XP z prvých 15 zápasov dňa: zostáva <b>' + dailyXpLeft() + '</b>. Ďalšie zápasy dávajú menej XP, väčšinu levelov získaš z denných cieľov, SBC, turnajov a sezónnych odmien.</div>';
    h += '<h3>Odomykanie funkcií</h3><div class="u9-box">' + allUnlocks().filter(function (x) { return x.ic !== '📦'; }).map(function (x) { return '<div class="row dim" style="justify-content:space-between"><span>' + x.ic + ' ' + esc(x.n) + '</span><span>Lv ' + x.lv + (x.lv <= lv.l ? ' <b class="ok">✔</b>' : ' 🔒') + '</span></div>'; }).join('') + '</div>';
    h += '<h3>Odomykanie balíčkov</h3><div class="u9-box">' + LV_STEPS.slice(0, 9).map(function (x, i) {
      const prevC = i ? LV_STEPS[i - 1][0] : 0;
      return '<div class="row dim" style="justify-content:space-between"><span>Level ' + x[1] + '</span><span>balíčky ' + (i ? 'do ' + fc(x[0]) + ' 🪙' : 'do ' + fc(x[0]) + ' 🪙') + (x[1] <= lv.l ? ' <b class="ok">✔</b>' : ' 🔒') + '</span></div>';
    }).join('') + '<div class="row dim" style="justify-content:space-between"><span>Level 44</span><span>balíčky nad 300 000 🪙' + (44 <= lv.l ? ' <b class="ok">✔</b>' : ' 🔒') + '</span></div></div>';
    h += '<h3>Odmeny za levely</h3>';
    const from = Math.max(1, lv.l - 1), to = Math.min(MAXLV, from + 14);
    for (let l = from; l <= to; l++) {
      const rw = levelReward(l);
      h += '<div class="rwl ' + (l === lv.l ? 'now' : l < lv.l ? 'done' : '') + '"><div class="lvc">' + l + '</div><div class="grow">' + esc(rewardText(rw)) + '</div>' + (l <= lv.l ? '<b class="ok">✔</b>' : '') + '</div>';
    }
    return h;
  }
  const IT_TABS = [['kit', 'Dresy'], ['badge', 'Znaky'], ['pat', 'Motívy'], ['col', 'Farby']];
  function viewItems() {
    const tab = UI.itTab || 'kit';
    const inv = S.inv;
    let h = '<div class="row" style="margin-bottom:8px"><button onclick="FM9a(\'sub\',\'club\',\'hub\')">‹ Klub</button><b class="grow">Spotrebné predmety</b></div>';
    h += '<div class="u9-box"><div class="row"><div>' + kitSvg(S.club.c1, S.club.c2, S.club.pat, 70) + '</div><div>' + badgeSvg(S.club.badge, S.club.c1, S.club.c2, 58) + '</div><div class="grow"><div class="dim">Názov klubu</div><input value="' + esc(S.club.name) + '" maxlength="24" onchange="FM9a(\'club\',\'name\',this.value)"></div></div></div>';
    h += '<div class="u9-sub">' + IT_TABS.map(function (t) { return '<button class="' + (tab === t[0] ? 'on' : '') + '" onclick="FM9a(\'itTab\',\'' + t[0] + '\')">' + t[1] + '</button>'; }).join('') + '</div>';
    if (tab === 'kit') {
      h += '<div class="dim" style="margin-bottom:6px">Dresy získaš z balíčkov predmetov, levelov, turnajov a SBC. Máš ' + inv.kits.length + ' z ' + kitClubs().length + '.</div><div class="itg">' +
        '<div class="it' + (!S.club.kit ? ' eq' : '') + '" onclick="FM9a(\'wearKit\',\'\')">' + kitSvg('#e63946', '#ffffff', 0, 46) + '<span>Vlastný</span></div>' +
        inv.kits.map(function (cl, i) { const k = clubKit(cl); return '<div class="it' + (S.club.kit === cl ? ' eq' : '') + '" onclick="FM9a(\'wearKit\',' + i + ')">' + kitSvg(k.c1, k.c2, k.pat, 46) + '<span>' + esc(cl) + '</span></div>'; }).join('') + '</div>';
    } else if (tab === 'badge') {
      let a = ''; for (let i = 0; i < BADGE_TOTAL; i++) { const own = inv.badges.indexOf(i) >= 0; a += '<div class="it' + (S.club.badge === i ? ' eq' : '') + (own ? '' : ' lk') + '" ' + (own ? 'onclick="FM9a(\'club\',\'badge\',' + i + ')"' : '') + '>' + badgeSvg(i, S.club.c1, S.club.c2, 40) + '<span>' + (own ? '#' + (i + 1) : '🔒') + '</span></div>'; }
      h += '<div class="itg">' + a + '</div>';
    } else if (tab === 'pat') {
      let a = ''; for (let i = 0; i < PAT_N.length; i++) { const own = inv.pats.indexOf(i) >= 0; a += '<div class="it' + (S.club.pat === i && !S.club.kit ? ' eq' : '') + (own ? '' : ' lk') + '" ' + (own ? 'onclick="FM9a(\'setPat\',' + i + ')"' : '') + '>' + kitSvg(S.club.c1, S.club.c2, i, 46) + '<span>' + (own ? PAT_N[i] : '🔒') + '</span></div>'; }
      h += '<div class="itg">' + a + '</div>';
    } else {
      const slot = UI.colSlot || 1;
      h += '<div class="row" style="margin-bottom:6px"><button class="' + (slot === 1 ? 'pr' : '') + '" onclick="FM9a(\'colSlot\',1)">Farba 1</button><button class="' + (slot === 2 ? 'pr' : '') + '" onclick="FM9a(\'colSlot\',2)">Farba 2</button><div class="dim">vyber, ktorú farbu meníš</div></div>';
      h += '<div class="itg">' + COLORS.map(function (c) { const own = inv.cols.indexOf(c) >= 0; const cur = (slot === 1 ? S.club.c1 : S.club.c2) === c; return '<div class="it' + (cur ? ' eq' : '') + (own ? '' : ' lk') + '" ' + (own ? 'onclick="FM9a(\'setCol\',\'' + c + '\')"' : '') + '>' + itemPreview('col', c, 40) + '<span>' + (own ? '' : '🔒') + '</span></div>'; }).join('') + '</div>';
    }
    h += '<div class="row" style="margin-top:12px"><button class="gd" onclick="FM9a(\'tab\',\'shop\');FM9a(\'sub\',\'shop\',\'items\')">Kúpiť predmety v obchode</button></div>';
    return h;
  }
  const CLUBACT = {
    itTab: function (t) { UI.itTab = t; render(); },
    colSlot: function (n) { UI.colSlot = n; render(); },
    wearKit: function (i) {
      if (i === '' || i == null) { S.club.kit = ''; }
      else { const cl = S.inv.kits[i]; if (!cl) return; const k = clubKit(cl); S.club.kit = cl; S.club.c1 = k.c1; S.club.c2 = k.c2; S.club.pat = k.pat; }
      persist(); render();
    },
    setPat: function (i) { if (S.inv.pats.indexOf(i) < 0) return; S.club.pat = i; S.club.kit = ''; persist(); render(); },
    setCol: function (c) { if (S.inv.cols.indexOf(c) < 0) return; if ((UI.colSlot || 1) === 1) S.club.c1 = c; else S.club.c2 = c; S.club.kit = ''; persist(); render(); }
  };
  // ------------------------------------------------------------------
  //  DETAIL HRÁČA, PREDAJ NA TRHU, TRANSFER ZOZNAM
  // ------------------------------------------------------------------
  const CSS3 = [
    '#u9-root .sb{display:flex;align-items:center;gap:6px;margin:3px 0;font-size:12px}',
    '#u9-root .sb span{width:38px;color:#93a4c0;font-weight:700}',
    '#u9-root .sb .b2{flex:1;height:7px;border-radius:4px;background:#0c1626;overflow:hidden}',
    '#u9-root .sb .b2 i{display:block;height:100%;border-radius:4px;animation:u9bar .7s ease-out}',
    '#u9-root .sb b{width:26px;text-align:right}',
    '@keyframes u9bar{from{width:0!important}}',
    '#u9-root .attg{margin-top:8px;border-top:1px solid #22324d;padding-top:6px}',
    '#u9-root .attg h5{margin:6px 0 2px;font-size:12px;color:#ffd76a;display:flex;justify-content:space-between}',
    '#u9-root .rg{display:flex;justify-content:space-between;align-items:center;background:#0c1626;border:1px solid #2a3b59;border-radius:10px;padding:8px 10px;margin-top:8px;font-size:13px}',
    '#u9-root .rg b{color:#ffd76a}',
    '#u9-root .tlc{font-variant-numeric:tabular-nums;font-weight:800}',
    '#u9-root .tlbar{height:6px;background:#0c1626;border-radius:3px;overflow:hidden;margin-top:4px}',
    '#u9-root .tlbar i{display:block;height:100%;background:linear-gradient(90deg,#34e08a,#ffd76a)}',
    '#u9-root .tli.done{border:1px solid #34e08a88;background:#0f2a22}',
    '#u9-root .tli.exp{border:1px solid #ff6b7a66}',
    '#u9-root .pillrow{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin-top:8px}',
    '#u9-root .priceinp{font-size:20px;font-weight:900;text-align:center}',
    '#u9-root .sl.dtgt .em{border:2px dashed #ffd76a;color:#ffd76a;animation:u9pl 1s infinite}',
    '@keyframes u9pl{50%{box-shadow:0 0 14px #ffd76a;transform:scale(1.04)}}',
    '#u9-root .sl.dprev .u9c{filter:brightness(1.15);box-shadow:0 0 16px #34e08a}',
    '#u9-root .dlt{position:absolute;top:2px;right:0;font-size:10px;font-weight:900;padding:0 3px;border-radius:6px;background:#0008}',
    '#u9-root .dlt.up{color:#34e08a}#u9-root .dlt.dn{color:#ff6b7a}',
    '#u9-root .benchem{width:calc(7.4px*5.6);height:calc(7.4px*7.6);border:1px dashed #3a4b69;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#5d7090;font-size:11px}'
  ].join('\n');

  const ATTR_GROUPS = [
    ['RÝCH', 'Tempo', ['Zrýchlenie', 'Šprint']],
    ['STR', 'Streľba', ['Finišovanie', 'Sila strely', 'Dlhé strely', 'Voleje', 'Penalty']],
    ['PAS', 'Prihrávanie', ['Vízia', 'Centre', 'Krátke prihrávky', 'Dlhé prihrávky', 'Krútenie']],
    ['DRI', 'Dribling', ['Obratnosť', 'Rovnováha', 'Reakcie', 'Kontrola lopty', 'Dribling']],
    ['OBR', 'Obrana', ['Zachytávanie', 'Postavenie', 'Hlavičky', 'Odber lopty', 'Štandardy obrany']],
    ['FYZ', 'Fyzika', ['Skok', 'Výdrž', 'Sila', 'Agresivita']]
  ];
  function statColor(v) { return v >= 85 ? '#34e08a' : v >= 75 ? '#9be34a' : v >= 65 ? '#ffd76a' : v >= 50 ? '#ff9f43' : '#ff6b7a'; }
  function statBar(lbl, v) { return '<div class="sb"><span>' + lbl + '</span><div class="b2"><i style="width:' + v + '%;background:' + statColor(v) + '"></i></div><b>' + v + '</b></div>'; }
  function detailAttrs(c, st) {
    return ATTR_GROUPS.map(function (gr, i) {
      const rows = gr[2].map(function (nm) {
        const v = clamp(Math.round(st[i] + (det(c.p + '|a|' + nm) - 0.5) * 14), 20, 99);
        return statBar(nm.length > 9 ? nm.slice(0, 9) + '.' : nm, v).replace('width:38px', 'width:38px');
      }).join('');
      return '<div class="attg"><h5><span>' + gr[1] + '</span><span>' + st[i] + '</span></h5>' + rows + '</div>';
    }).join('');
  }
  function cardDetail(u) {
    const c = cardByU(u); if (!c) return;
    UI.detail = u;
    const p = DB.byId[c.p], st = cardStats(c), R = RAR[c.r];
    const gk = p.pos === 'GK', labels = gk ? STG : STN;
    statsOf(p);
    const inL = S.lineup.indexOf(u) >= 0, inB = S.bench.indexOf(u) >= 0;
    const rg = priceRange(c), tr = trendOf(c);
    const sl = tlSlots(), fr = sl - (S.tl || []).length;
    const tlLocked = !unlocked('tl');
    let h = '<div class="row" style="justify-content:center">' + cardHtml(c, { sz: 'lg' }) + '</div>' +
      '<h3 style="text-align:center;margin:10px 0 2px">' + esc(p.name) + '</h3>' +
      '<div class="dim" style="text-align:center">' + esc(R.n) + ' • ' + p.pos + (p.alt.length ? ' / ' + p.alt.join(', ') : '') + ' • ' + p.age + ' r.</div>' +
      '<div class="pillrow"><span class="pill">' + esc(p.club) + '</span><span class="pill">' + esc(LGBY[p.lg].n) + '</span><span class="pill">' + esc(NATN[p.nat] || p.nat) + '</span>' + ((inL || inB) ? '<span class="pill ok">' + (inL ? 'v zostave' : 'na lavičke') + '</span>' : '') + '</div>';
    if (BOOST[c.r]) h += '<div class="rg" style="border-color:#ffd76a66"><span>⚡ ' + esc(boostText(c.r)) + '</span></div>';
    h += '<div style="margin-top:10px">' + st.map(function (v, i) { return statBar(labels[i], v); }).join('') + '</div>';
    if (!gk) h += '<details style="margin-top:6px"><summary class="dim" style="cursor:pointer">Podrobné atribúty</summary>' + detailAttrs(c, st) + '</details>';
    h += '<div class="pillrow"><span class="pill">Skill moves ' + '★'.repeat(p.sm || 1) + '</span><span class="pill">Slabá noha ' + '★'.repeat(p.wf || 3) + '</span></div>';
    h += '<div class="rg"><span>Trhová cena</span><b>🪙 ' + fc(rg.base) + ' ' + (tr > 0 ? '<span class="ok">▲</span>' : tr < 0 ? '<span class="bad">▼</span>' : '') + '</b></div>' +
      '<div class="rg"><span>Na trhu sa pohybuje</span><b>' + fc(rg.min) + ' – ' + fc(rg.max) + '</b></div>' +
      '<div class="rg"><span>Rýchly predaj (hneď)</span><b>🪙 ' + fc(quickValue(c)) + '</b></div>';
    h += '<div class="row" style="margin-top:12px;justify-content:center">' +
      ((inL || inB) ? '<button onclick="FM9a(\'cardToClub\',' + u + ')">🏠 Do klubu</button>' : '<button class="pr" onclick="FM9a(\'toLineup\',' + u + ')">Do zostavy</button>') +
      '<button class="gd" ' + (fr > 0 && !tlLocked ? '' : 'disabled') + ' onclick="FM9a(\'tlOpen\',' + u + ')">🏷️ Predať na trhu</button>' +
      '<button class="dg" onclick="FM9a(\'sellOne\',' + u + ')">⚡ Rýchly predaj</button>' +
      '<button onclick="FM9a(\'closeModal\')">Zavrieť</button></div>';
    if (tlLocked) h += '<div class="dim" style="text-align:center;margin-top:6px">🔒 Predaj na trhu sa odomkne na leveli ' + UNL.tl.lv + '.</div>';
    else if (fr <= 0) h += '<div class="dim" style="text-align:center;margin-top:6px">Všetky miesta na trhu sú obsadené (' + sl + ').</div>';
    setModal(h);
  }
  function cardToClub(u) {
    const li = S.lineup.indexOf(u), bi = S.bench.indexOf(u);
    if (li >= 0) S.lineup[li] = 0; if (bi >= 0) S.bench[bi] = 0;
    fixLineup(); persist(); UI.modal = null; toast('Hráč poslaný do klubu.'); render();
  }

  // ---- predaj na trhu ----
  function tlEstText(price, c) {
    const rg = priceRange(c);
    if (!isFinite(price) || price < rg.min || price > rg.max) return '<span class="bad">Cena musí byť v rozpätí ' + fc(rg.min) + ' – ' + fc(rg.max) + '</span>';
    const e = sellEstimate(price, rg.base);
    return 'Predá sa približne za <b>' + fmtDur(e.lo) + ' – ' + fmtDur(e.hi) + '</b>' + (e.risk > 0 ? '<div class="bad" style="font-size:12px">Pri vysokej cene sa môže nájsť kupec až neskôr alebo vôbec (~' + Math.round(e.risk * 100) + ' %).</div>' : '');
  }
  function tlOpen(u) {
    const c = cardByU(u); if (!c) return;
    if ((S.tl || []).length >= tlSlots()) { toast('Všetky miesta na predaj sú obsadené.', 1); return; }
    const rg = priceRange(c);
    UI.tlp = { u: u, price: rg.base };
    renderTlModal();
  }
  function renderTlModal() {
    const t = UI.tlp; if (!t) return;
    const c = cardByU(t.u); if (!c) { UI.tlp = null; return; }
    const p = DB.byId[c.p], rg = priceRange(c);
    const inUse = S.lineup.indexOf(t.u) >= 0 || S.bench.indexOf(t.u) >= 0;
    const h = '<div class="row" style="align-items:center">' + cardHtml(c, { sz: 'sm' }) + '<div class="grow"><b>' + esc(p.name) + '</b><div class="dim">' + p.pos + ' • ' + esc(p.club) + '</div><div class="dim">Voľné miesta: ' + (tlSlots() - (S.tl || []).length) + ' / ' + tlSlots() + '</div></div></div>' +
      '<div class="rg"><span>Tento hráč sa na trhu pohybuje od</span><b>' + fc(rg.min) + ' do ' + fc(rg.max) + '</b></div>' +
      '<div class="rg"><span>Trhová cena</span><b>🪙 ' + fc(rg.base) + '</b></div>' +
      '<div style="margin-top:10px"><div class="dim">Tvoja cena (poplatok 5 %)</div><input id="tl-in" class="priceinp" type="number" inputmode="numeric" value="' + t.price + '" oninput="FM9a(\'tlIn\',this.value)"></div>' +
      '<div class="row" style="justify-content:center;margin-top:6px"><button onclick="FM9a(\'tlSet\',\'min\')">Min</button><button onclick="FM9a(\'tlSet\',\'mid\')">Trhová</button><button onclick="FM9a(\'tlSet\',\'max\')">Max</button></div>' +
      '<div id="tl-est" style="text-align:center;margin-top:10px;font-size:13px">' + tlEstText(t.price, c) + '</div>' +
      '<div id="tl-net" class="rg"><span>Dostaneš po poplatku</span><b>🪙 ' + fc(Math.floor(t.price * (1 - TL_FEE))) + '</b></div>' +
      (inUse ? '<div class="dim" style="text-align:center;margin-top:6px">Hráč bude odobratý zo zostavy.</div>' : '') +
      '<div class="row" style="margin-top:12px;justify-content:center"><button class="gd" onclick="FM9a(\'tlConfirm\')">Vystaviť na predaj</button><button onclick="FM9a(\'cardInfo\',' + t.u + ')">Späť</button></div>';
    setModal(h);
  }
  function tlLive() {
    const t = UI.tlp; if (!t) return;
    const c = cardByU(t.u); if (!c) return;
    const e = g('tl-est'), n = g('tl-net');
    if (e) e.innerHTML = tlEstText(t.price, c);
    if (n) n.innerHTML = '<span>Dostaneš po poplatku</span><b>🪙 ' + fc(Math.floor((isFinite(t.price) ? t.price : 0) * (1 - TL_FEE))) + '</b>';
  }

  // ---- zoznam predaja ----
  function tlRow(x) {
    const p = DB.byId[x.card.p];
    const net = Math.floor(x.price * (1 - TL_FEE));
    const card = cardHtml({ p: x.card.p, r: x.card.r, o: x.card.o, u: 0 }, { sz: 'xs' });
    if (x.st === 'sold') return '<div class="li tli done">' + card + '<div class="grow"><b>' + esc(p.name) + '</b><div class="ok" style="font-weight:800">✅ Predané za ' + fc(x.price) + '</div><div class="dim">Po poplatku ' + fc(net) + '</div></div><button class="pr" onclick="FM9a(\'tlClaim\',' + x.id + ')">Vyzdvihnúť 🪙 ' + fc(net) + '</button></div>';
    if (x.st === 'exp') return '<div class="li tli exp">' + card + '<div class="grow"><b>' + esc(p.name) + '</b><div class="bad" style="font-weight:800">⌛ Nikto nekúpil</div><div class="dim">Cena ' + fc(x.price) + ' bola príliš vysoká.</div></div><button onclick="FM9a(\'tlClaim\',' + x.id + ')">Späť do klubu</button></div>';
    const left = Math.max(0, x.t0 + x.dur - Date.now());
    return '<div class="li tli">' + card + '<div class="grow"><b>' + esc(p.name) + '</b><div class="dim">Cena: 🪙 ' + fc(x.price) + '</div><div class="dim">Predáva sa… <span class="tlc" data-end="' + (x.t0 + x.dur) + '">' + fmtDur(left / 1000) + '</span></div><div class="tlbar"><i data-t0="' + x.t0 + '" data-dur="' + x.dur + '" style="width:' + Math.min(100, Math.round((1 - left / x.dur) * 100)) + '%"></i></div></div><button class="dg" onclick="FM9a(\'tlClaim\',' + x.id + ')">Zrušiť</button></div>';
  }
  function viewTL() {
    tlTick();
    const list = (S.tl || []).slice().sort(function (a, b) { return (a.st === 'act' ? 1 : 0) - (b.st === 'act' ? 1 : 0) || a.t0 - b.t0; });
    const done = tlDoneN();
    let h = '<div class="u9-box"><div class="row"><div class="grow"><b>Môj predaj</b><div class="dim">Miesta: ' + list.length + ' / ' + tlSlots() + ' • viac miest sa odomyká s levelom</div></div>' + (done ? '<button class="pr" onclick="FM9a(\'tlClaimAll\')">Vyzdvihnúť všetko (' + done + ')</button>' : '') + '</div>' +
      '<div class="dim" style="margin-top:6px">Kartu vystavíš cez Tím → Zbierka (ťuk na kartu) alebo v zostave cez ℹ️ Detail. Predá sa aj keď hru zavrieš, tržbu si potom vyzdvihneš tu. Čím nižšia cena, tým rýchlejší predaj.</div></div>';
    if (!list.length) h += '<div class="u9-box dim">Zatiaľ nič nepredávaš.</div>';
    else h += '<div class="list">' + list.map(tlRow).join('') + '</div>';
    return h;
  }
  function viewMarket() {
    const sub = UI.sub.market === 'mine' ? 'mine' : 'buy';
    const n = (S.tl || []).length, d = tlDoneN();
    let h = subBar('market', [['buy', 'Kúpiť'], ['mine', 'Môj predaj (' + n + (d ? ' • 🔔' + d : '') + ')']]);
    if (sub === 'mine') return h + (unlocked('tl') ? viewTL() : lockBox(UNL.tl.n, UNL.tl.lv));
    return h + (unlocked('mk') ? viewMarketBuy() : lockBox(UNL.mk.n, UNL.mk.lv));
  }
  let TL_TIMER = null;
  function tlStartTimer() {
    if (TL_TIMER) return;
    TL_TIMER = setInterval(function () {
      if (!S || !DB.ready) return;
      const root = g('u9-root'); if (!root || root.style.display === 'none') return;
      const ch = S.tl && S.tl.length ? tlTick() : 0;
      if (ch) {
        const sold = S.tl.filter(function (x) { return x.st === 'sold'; }).length;
        toast(sold ? '💰 Hráč sa predal! Vyzdvihni tržbu v Trh → Môj predaj.' : '⌛ Ponuka vypršala.');
        if (!UI.po && !UI.live) render();
        return;
      }
      if (UI.tab === 'market' && UI.sub.market === 'mine') {
        const now = Date.now();
        root.querySelectorAll('.tlc[data-end]').forEach(function (el) { el.textContent = fmtDur((Number(el.getAttribute('data-end')) - now) / 1000); });
        root.querySelectorAll('.tlbar i[data-t0]').forEach(function (el) { const t0 = Number(el.getAttribute('data-t0')), d = Number(el.getAttribute('data-dur')); el.style.width = Math.min(100, Math.round((now - t0) / d * 100)) + '%'; });
      }
    }, 1000);
  }
  const TLACT = {
    cardInfo: function (u) { cardDetail(Number(u)); },
    cardToClub: function (u) { cardToClub(Number(u)); },
    tlOpen: function (u) { tlOpen(Number(u)); },
    tlIn: function (v) { if (!UI.tlp) return; UI.tlp.price = Math.round(Number(v)); tlLive(); },
    tlSet: function (w) {
      const t = UI.tlp; if (!t) return; const c = cardByU(t.u); if (!c) return;
      const rg = priceRange(c);
      t.price = w === 'min' ? rg.min : (w === 'max' ? rg.max : rg.base);
      renderTlModal();
    },
    tlConfirm: function () {
      const t = UI.tlp; if (!t) return;
      const e = tlList(t.u, t.price);
      if (e) { toast(e, 1); return; }
      UI.tlp = null; UI.modal = null; persist(); toast('Vystavené na predaj.'); render();
    },
    tlClaim: function (id) {
      const r = tlClaim(Number(id));
      persist();
      if (r > 0) toast('Pripísané 🪙 ' + fc(r)); else if (r < 0) toast('Karta je späť v klube.');
      render();
    },
    tlClaimAll: function () {
      const r = tlClaimAll(); persist();
      toast(r.coins ? 'Pripísané 🪙 ' + fc(r.coins) + (r.back ? ' • späť ' + r.back + ' kariet' : '') : (r.back ? 'Karty sú späť v klube.' : 'Nič na vyzdvihnutie.'));
      render();
    }
  };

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
    const need = packLv(d), locked = lvlOf(S.xp).l < need;
    const can = !locked && (cur === 'p' ? S.pts >= c : S.coins >= c);
    return '<div class="packt' + (locked ? ' lock' : '') + '"><div class="pack" style="--pa:' + col[0] + ';--pb:' + col[1] + '">' + (locked ? '🔒' : d.pick ? '🎯' : '📦') + '</div><div class="grow"><b>' + esc(d.n) + '</b>' + (locked ? ' <span class="lkb">🔒 Lv ' + need + '</span>' : '') + (d.pick ? ' <span class="pill">výber 1 z ' + slotsCount(d) + '</span>' : ' <span class="pill">' + slotsCount(d) + ' kariet</span>') +
      '<div class="dim">' + esc(packDesc(d)) + '</div><div class="dim">' + odds + ' <a style="color:#7fd1ff" onclick="event.stopPropagation();FM9a(\'odds\',\'' + d.id + '\')">📊 šance</a></div></div><button class="' + (cur === 'p' ? 'gd' : 'pr') + '" ' + (can ? '' : 'style="opacity:.5"') + ' onclick="FM9a(\'buyPack\',\'' + d.id + '\',\'' + cur + '\')">' + (cur === 'p' ? '💎 ' : '🪙 ') + fc(c) + '</button></div>';
  }
  function packLv(d) { if (/^(bronze|silver)(P|J|JP)?$/.test(d.id) && !d.pick) return 1; computeCosts(); return lvForCost(d.c); }
  const BANDS = [['all', 'Všetko'], ['a', 'do 25 000'], ['b', '25 – 100 tis.'], ['c', '100 – 500 tis.'], ['d', '500 tis.+']];
  function inBand(c, b) { return b === 'all' || (b === 'a' && c <= 25000) || (b === 'b' && c > 25000 && c <= 100000) || (b === 'c' && c > 100000 && c <= 500000) || (b === 'd' && c > 500000); }
  const COIN_PACKS = [[5000, '0,99 €'], [15000, '2,49 €'], [40000, '5,99 €'], [100000, '12,99 €'], [300000, '29,99 €'], [1000000, '79,99 €']];
  const PTS_PACKS = [[100, '0,99 €'], [250, '1,99 €'], [600, '4,49 €'], [1200, '8,99 €'], [2500, '17,99 €'], [6500, '44,99 €']];

  function viewShop() {
    computeCosts();
    let h = subBar('shop', [['basic', 'Základné'], ['pick', 'Výber hráča'], ['promo', 'Promo'], ['cards', 'Karty'], ['items', 'Predmety'], ['pts', 'Za body'], ['cur', 'Mena'], ['inbox', 'Moje balíčky (' + S.inbox.length + ')']]);
    const sub = UI.sub.shop;
    { const lv = lvlOf(S.xp); h += '<div class="u9-box row" style="cursor:pointer" onclick="FM9a(\'tab\',\'club\');FM9a(\'sub\',\'club\',\'levels\')"><b style="color:#ffd76a">Lv ' + lv.l + '</b><div class="grow"><span class="xpt" style="height:8px"><i style="width:' + (lv.need ? Math.round(lv.cur / lv.need * 100) : 100) + '%"></i></span></div><span class="dim">Lepšie balíčky sa odomykajú s levelom 🔒</span></div>'; }
    if (S.pick) h += '<div class="u9-box">Máš rozpracovaný balíček s výberom. <button class="pr" onclick="FM9a(\'resumePick\')">Pokračovať</button></div>';
    if (sub === 'cards') h += unlocked('cards') ? viewSpecialCards() : lockBox(UNL.cards.n, UNL.cards.lv);
    else if (sub === 'items') h += unlocked('items') ? viewItemShop() : lockBox(UNL.items.n, UNL.items.lv);
    else if (sub === 'basic') h += '<div class="list">' + PACKS.filter(function (d) { return d.sec === 'basic'; }).map(function (d) { return packTile(d, 'c'); }).join('') + '</div>';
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
    S.st.packs++; objAdd('open', 1); gainXp(5); spAdd(8);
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
  function cardTier(c) { const R = RAR[c.r]; return (R.sp && c.r !== 'totw') || c.o >= 88 ? 3 : (R.sp || c.o >= 84) ? 2 : c.o >= 78 ? 1 : 0; }
  function poClear(po) { (po.timers || []).forEach(clearTimeout); po.timers = []; }
  function poLater(po, ms, fn) { const t = setTimeout(function () { if (UI.po === po) fn(); }, ms); (po.timers = po.timers || []).push(t); }
  function renderPO() {
    const po = UI.po; const el = g('u9-modal');
    if (!po) { renderModal(); return; }
    const best = bestOf(po.cards), col = RAR[best.r].b, tier = cardTier(best);
    const st = po.stage;
    let h = '';
    if (st === 'pack' || st === 'charge' || st === 'burst') {
      const pc = packColors(po.def);
      const hot = tier >= 2;
      h = '<div class="po" id="u9-po" style="--bg:' + (st === 'pack' ? '#17233b' : col + '55') + '"><div class="rays" style="--rc:' + (st === 'pack' ? '#ffffff14' : col + '55') + '"></div><div class="inner">' +
        '<h3>' + esc(po.def.n) + '</h3><div style="position:relative;height:250px;display:flex;align-items:center;justify-content:center;margin:14px 0">' +
        (st !== 'pack' ? '<i class="ringx" style="--g:' + col + '"></i><i class="ringx" style="--g:' + col + ';animation-delay:.35s"></i><i class="ringx" style="--g:#fff;animation-delay:.7s"></i>' : '') +
        '<div class="pack big ' + (st === 'charge' ? 'charge' : '') + '" style="--pa:' + pc[0] + ';--pb:' + pc[1] + ';--g:' + (st === 'pack' ? '#ffffff' : col) + '" ' + (st === 'pack' ? 'onclick="FM9a(\'poGo\')"' : '') + '>' + (po.def.pick ? '🎯' : '📦') + '</div>' +
        (st === 'charge' ? '<div style="position:absolute;left:50%;top:50%">' + partsHtml(26, [col, '#fff', '#ffd76a']) + '</div><i class="streak" style="--g:' + col + '"></i><i class="streak" style="--g:' + col + ';margin-left:-70px;animation-delay:.25s"></i><i class="streak" style="--g:' + col + ';margin-left:60px;animation-delay:.5s"></i>' : '') + '</div>' +
        (st === 'pack' ? '<div class="dim" style="margin-bottom:12px">Ťukni na balíček</div><button class="pr" style="font-size:16px;padding:12px 26px" onclick="FM9a(\'poGo\')">Otvoriť</button> <button onclick="FM9a(\'poSkip\')">Preskočiť animáciu</button>' : st === 'charge' ? '<div class="rvt" style="--t:1.5s">' + (hot ? 'Niečo vzácne sa blíži…' : 'Otváram…') + '</div>' : '') +
        '</div>' + (st === 'burst' ? '<div class="wflash"></div>' : '') + '</div>';
    } else if (st === 'reveal') {
      const c = po.cards[po.i];
      const R = RAR[c.r], p = DB.byId[c.p], t = cardTier(c);
      h = '<div class="po" id="u9-po" style="--bg:' + R.a + 'aa;--g:' + R.b + '" onclick="FM9a(\'rvSkip\')"><div class="rays" id="rv-rays" style="--rc:' + R.b + '55;display:none"></div><div class="inner">' +
        '<div class="dim">' + (po.i + 1) + ' / ' + po.cards.length + '</div><div class="wo" id="rv-wo" style="height:16px"></div><div class="rvt" id="rv-t" style="height:34px"></div>' +
        '<div id="rv-card" style="visibility:hidden;margin:6px 0;display:flex;justify-content:center;position:relative"><div id="rv-parts" style="position:absolute;left:50%;top:50%"></div>' + cardHtml(c, { sz: 'xl' }) + '</div>' +
        '<div id="rv-info" style="opacity:0;transition:opacity .4s"><h3>' + esc(p.name) + '</h3><div class="dim">' + esc(R.n) + ' • ' + fc(cardPrice(c)) + ' coinov' + (BOOST[c.r] ? ' • ⚡ ' + boostText(c.r).replace('Bonus: ', '') : '') + '</div>' +
        '<div class="row" style="justify-content:center;margin-top:12px"><button class="pr" onclick="event.stopPropagation();FM9a(\'poNext\')">' + (po.i + 1 < po.cards.length ? 'Ďalšia karta' : 'Zhrnutie') + '</button><button onclick="event.stopPropagation();FM9a(\'poSum\')">Preskočiť</button></div></div></div></div>';
    } else if (st === 'choose') {
      h = '<div class="po" id="u9-po" style="--bg:' + RAR[best.r].a + '88"><div class="rays" style="--rc:' + col + '33"></div><div class="inner"><h3>Vyber jednu kartu</h3><div class="chooseg">' + po.cards.map(function (c, i) {
        const ct = cardTier(c);
        return '<div class="cwrap" style="animation-delay:' + (i * 0.35) + 's">' + cardHtml(c, { sz: po.cards.length > 3 ? 'sm' : 'lg', sel: po.sel === i, click: "FM9a('poSel'," + i + ")" }) + '<div class="price">' + fc(cardPrice(c)) + '</div>' + (ct >= 2 ? '<div class="dim" style="color:' + RAR[c.r].b + '">' + esc(RAR[c.r].n) + '</div>' : '') + '</div>';
      }).join('') + '</div><div class="row" style="justify-content:center;margin-top:16px"><button class="pr" ' + (po.sel >= 0 ? '' : 'disabled') + ' onclick="FM9a(\'poTake\')">Vybrať kartu</button></div></div></div>';
    } else {
      const sel = po.cards.filter(function (c) { return po.sell[c.u]; });
      const sum = sel.reduce(function (a, c) { return a + sellValue(c); }, 0);
      h = '<div class="po" id="u9-po" style="--bg:' + RAR[best.r].a + '66;align-items:flex-start;overflow-y:auto"><div class="inner" style="margin:auto"><h3>Získané karty</h3><div class="row sumg" style="justify-content:center;gap:8px">' + po.cards.map(function (c, i) {
        return '<div class="cwrap" style="animation-delay:' + (i * 0.09) + 's">' + cardHtml(c, { sz: 'sm', sel: !!po.sell[c.u], click: "FM9a('poToggle'," + c.u + ")" }) + '<div class="price">' + fc(cardPrice(c)) + '</div><small>' + (po.sell[c.u] ? 'na predaj' : 'v klube') + '</small></div>';
      }).join('') + '</div>' +
        '<div class="dim" style="margin-top:8px">Ťuknutím označíš kartu na predaj.</div><div class="row" style="justify-content:center;margin-top:10px"><button class="dg" ' + (sel.length ? '' : 'disabled') + ' onclick="FM9a(\'poSell\')">Predať vybrané (' + sel.length + ') za ' + fc(sum) + '</button><button class="pr" onclick="FM9a(\'poDone\')">Hotovo</button></div></div></div>';
    }
    el.innerHTML = h;
    if (st === 'reveal') rvRun(po);
  }
  function rvRun(po) {
    poClear(po);
    const c = po.cards[po.i], p = DB.byId[c.p], R = RAR[c.r], t = cardTier(c);
    const root = g('u9-po'); if (!root) return;
    const $ = function (id) { return g(id); };
    const L = LGBY[p.lg] || { n: '' };
    const seq = t >= 3 ? [[p.nat, 850], [L.n || p.lg, 800], [p.club, 800]] : t === 2 ? [[p.nat, 520], [p.club, 520]] : t === 1 ? [[p.nat, 380]] : [];
    let at = 0;
    const out = { total: 0 };
    seq.forEach(function (x) {
      poLater(po, at, function () { const e = $('rv-t'); if (e) { e.style.setProperty('--t', x[1] + 'ms'); e.textContent = x[0]; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; } });
      at += x[1];
    });
    if (t >= 2) poLater(po, Math.max(0, at - 250), function () { const w = root.querySelector('.wflash'); if (!w) { const d = document.createElement('div'); d.className = 'wflash'; root.appendChild(d); } });
    poLater(po, at, function () {
      const cd = $('rv-card'); if (!cd) return;
      cd.style.visibility = 'visible';
      const inner = cd.querySelector('.u9c'); if (inner) { inner.style.animation = 'u9slam .7s cubic-bezier(.2,.9,.3,1) both'; }
      const rays = $('rv-rays'); if (rays && t >= 1) rays.style.display = 'block';
      const pr = $('rv-parts'); if (pr && t >= 1) pr.innerHTML = partsHtml(t >= 3 ? 60 : t === 2 ? 36 : 18, [R.b, '#fff', R.ac || '#ffd76a']);
      if (t >= 2) { root.classList.add('shk'); }
      const wo = $('rv-wo'); if (wo && t >= 3) { wo.textContent = c.r === 'icon' ? 'I K O N A' : 'W A L K O U T'; wo.className = 'wo fadein'; }
      const tx = $('rv-t'); if (tx) { tx.style.animation = 'none'; tx.textContent = ''; }
    });
    poLater(po, at + 700, function () { const inf = $('rv-info'); if (inf) inf.style.opacity = 1; po.rvDone = true; });
    po.rvAt = at;
  }
  function rvSkip() {
    const po = UI.po; if (!po || po.stage !== 'reveal' || po.rvDone) return;
    poClear(po);
    const cd = g('rv-card'), inf = g('rv-info'), tx = g('rv-t'), rays = g('rv-rays');
    if (cd) { cd.style.visibility = 'visible'; const i = cd.querySelector('.u9c'); if (i) i.style.animation = ''; }
    if (inf) inf.style.opacity = 1; if (tx) tx.textContent = ''; if (rays && cardTier(po.cards[po.i]) >= 1) rays.style.display = 'block';
    po.rvDone = true;
  }
  function poGo() {
    const po = UI.po; if (!po || po.stage !== 'pack') return;
    poClear(po);
    po.stage = 'charge'; renderPO();
    poLater(po, 1700, function () {
      po.stage = 'burst'; renderPO();
      poLater(po, 650, function () { po.stage = po.pick ? 'choose' : 'reveal'; po.i = 0; po.rvDone = false; renderPO(); });
    });
  }
  function startOpenSingle(card, title) {
    const c = addCard(card);
    UI.po = { def: { n: title || 'Špeciálna karta', single: true, slots: [], id: 'single' }, cards: [c], stage: 'reveal', i: 0, pick: false, sel: -1, sell: {}, rvDone: false };
    persist(); renderPO();
  }

  // ---------- ŠPECIÁLNE KARTY V OBCHODE ----------
  function specialStock(key) {
    const day = dayKey(), r = sr('spshop|' + day + '|' + key), R = RAR[key], n = key === 'icon' ? 9 : key === evKey() ? 30 : 18;
    const out = [], seen = {};
    for (let i = 0; i < n * 2 && out.length < n; i++) {
      let c;
      if (key === 'icon') { const p = DB.icons[Math.floor(r() * DB.icons.length)]; c = { p: p.id, r: 'icon', o: p.ovr }; }
      else { const t = out.length / Math.max(1, n - 1); c = drawPromo(key, { min: Math.round(R.min + (R.max + R.b1 - R.min) * t * 0.85) }, r); }
      if (seen[c.p]) continue; seen[c.p] = 1;
      c.i = out.length; out.push(c);
    }
    out.sort(function (a, b) { return a.o - b.o; });
    out.forEach(function (c, i) { c.i = i; });
    return out;
  }
  function spPrice(c) { return roundNice(cardPrice(c) * 1.12); }
  function spBoughtKey(key, i) { return dayKey() + '|' + key + '|' + i; }
  function viewSpecialCards() {
    const keys = PROMO_KEYS;
    const key = UI.spKey && RAR[UI.spKey] ? UI.spKey : keys[0];
    S.mk.spb = S.mk.spb || {};
    let h = '<div class="dim" style="margin-bottom:6px">Každý deň nový výber špeciálnych kariet za pevnú cenu. Predávať karty môžeš v Zbierke (ťuknutím na kartu alebo výberom viacerých).</div>';
    h += '<div class="u9-sub">' + keys.map(function (k) { return '<button class="' + (k === key ? 'on' : '') + '" style="border-bottom:3px solid ' + RAR[k].b + '" onclick="FM9a(\'spKey\',\'' + k + '\')">' + esc(RAR[k].n) + '</button>'; }).join('') + '</div>';
    const st = specialStock(key);
    h += '<div class="cards" style="justify-content:center;gap:12px">' + st.map(function (c) {
      const bought = S.mk.spb[spBoughtKey(key, c.i)];
      return '<div class="cwrap" style="' + (bought ? 'opacity:.35' : '') + '">' + cardHtml(c, { sz: 'sm', click: bought ? '' : "FM9a('spOpen','" + key + "'," + c.i + ")" }) + '<div class="price">' + (bought ? 'Predané' : fc(spPrice(c))) + '</div></div>';
    }).join('') + '</div>';
    h += '<div class="row" style="margin-top:12px"><button class="dg" onclick="FM9a(\'tab\',\'team\');FM9a(\'sub\',\'team\',\'coll\')">Predať karty (Zbierka)</button></div>';
    return h;
  }
  function spOpen(key, i) {
    const c = specialStock(key)[i]; if (!c) return;
    const price = spPrice(c), p = DB.byId[c.p], R = RAR[c.r];
    const st = cardStats(c);
    UI.modal = '<div class="row" style="justify-content:center;margin:6px 0">' + cardHtml(c, { sz: 'lg' }) + '</div><h3 style="text-align:center">' + esc(p.name) + '</h3><div class="dim" style="text-align:center">' + esc(R.n) + ' • ' + p.pos + (p.alt.length ? ' / ' + p.alt.join(', ') : '') + ' • ' + esc(p.club) + '</div>' +
      (BOOST[c.r] ? '<div class="u9-box" style="margin:8px 0;text-align:center">⚡ ' + esc(boostText(c.r)) + '</div>' : '') +
      '<div class="row" style="justify-content:center;margin:8px 0">' + st.map(function (v, k) { return '<div class="stat" style="min-width:44px"><b style="font-size:15px">' + v + '</b><span class="dim">' + (p.pos === 'GK' ? STG[k] : STN[k]) + '</span></div>'; }).join('') + '</div>' +
      '<div class="row" style="justify-content:center;margin-top:8px"><button class="pr" onclick="FM9a(\'spBuy\',\'' + key + '\',' + i + ')">Kúpiť za 🪙 ' + fc(price) + '</button><button onclick="FM9a(\'closeModal\')">Zavrieť</button></div><div class="dim" style="text-align:center;margin-top:6px">Predajná hodnota: ' + fc(sellValue(c)) + '</div>';
    renderModal();
  }
  function spBuy(key, i) {
    const c = specialStock(key)[i]; if (!c) return;
    S.mk.spb = S.mk.spb || {};
    if (S.mk.spb[spBoughtKey(key, i)]) { toast('Táto karta je už predaná.', 1); return; }
    const price = spPrice(c);
    if (!spendCoins(price)) { toast('Nemáš dosť coinov.', 1); return; }
    S.mk.spb[spBoughtKey(key, i)] = 1; S.st.bought++;
    UI.modal = null;
    startOpenSingle({ p: c.p, r: c.r, o: c.o }, 'Kúpená karta');
    render();
  }

  // ---------- PREDMETY V OBCHODE ----------
  const ITEM_PACKS = [
    { id: 'ik', n: 'Balíček dresov', ic: '👕', desc: '1 náhodný dres klubu', cost: 1500, give: ['kit'] },
    { id: 'ib', n: 'Balíček znakov', ic: '🛡️', desc: '1 náhodný znak', cost: 900, give: ['badge'] },
    { id: 'ip', n: 'Balíček motívov a farieb', ic: '🎨', desc: '1 motív + 1 farba', cost: 700, give: ['pat', 'col'] },
    { id: 'iv', n: 'Veľký balíček predmetov', ic: '🎁', desc: '2 dresy, znak, motív, farba', cost: 5500, give: ['kit', 'kit', 'badge', 'pat', 'col'] },
    { id: 'ig', n: 'Zlatý balíček dresov', ic: '🌟', desc: '3 náhodné dresy', pts: 60, give: ['kit', 'kit', 'kit'] }
  ];
  function viewItemShop() {
    return '<div class="dim" style="margin-bottom:8px">Predmety si môžeš nasadiť v Klube → Spotrebné predmety.</div><div class="list">' + ITEM_PACKS.map(function (d) {
      const can = d.pts ? S.pts >= d.pts : S.coins >= d.cost;
      return '<div class="packt"><div class="pack" style="--pa:#2a6fd6;--pb:#8fd1ff">' + d.ic + '</div><div class="grow"><b>' + esc(d.n) + '</b><div class="dim">' + esc(d.desc) + '</div></div><button class="' + (d.pts ? 'gd' : 'pr') + '" ' + (can ? '' : 'style="opacity:.5"') + ' onclick="FM9a(\'buyItems\',\'' + d.id + '\')">' + (d.pts ? '💎 ' + d.pts : '🪙 ' + fc(d.cost)) + '</button></div>';
    }).join('') + '</div>';
  }
  function buyItems(id) {
    const d = ITEM_PACKS.filter(function (x) { return x.id === id; })[0]; if (!d) return;
    if (d.pts) { if (S.pts < d.pts) { toast('Nemáš dosť bodov.', 1); return; } S.pts -= d.pts; }
    else if (!spendCoins(d.cost)) { toast('Nemáš dosť coinov.', 1); return; }
    const got = d.give.map(function (t) { return giveItem(t); });
    gainXp(5); persist();
    showItems(got, d.n); render();
  }
  function showItems(got, title) {
    UI.modal = '<div class="lvu"><div class="rays"></div><div style="position:relative"><div class="lvt" style="font-size:12px">' + esc(title).toUpperCase() + '</div>' +
      '<div style="position:absolute;left:50%;top:40%">' + partsHtml(26, ['#ffd76a', '#4cc3ff', '#fff', '#34e08a']) + '</div>' +
      '<div class="row sumg" style="justify-content:center;gap:10px;margin:16px 0">' + got.map(function (x, i) { return '<div class="cwrap" style="animation-delay:' + (i * 0.2) + 's;width:84px">' + (x.none ? '<div style="font-size:34px">🪙</div>' : itemPreview(x.type, x.id, 56)) + '<small>' + esc(x.txt) + '</small></div>'; }).join('') + '</div>' +
      '<div class="row" style="justify-content:center"><button class="pr" onclick="FM9a(\'closeModal\')">Super</button></div></div></div>';
    renderModal();
  }

  // ------------------------------------------------------------------
  //  TRH
  // ------------------------------------------------------------------
  function viewMarketBuy() {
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
  //  UDALOSTI, SEZÓNNY PAS, ŠANCE BALÍČKOV, GARANCIA
  // ------------------------------------------------------------------
  const EV_KEYS = ['foot', 'hero', 'thun', 'cent', 'fant', 'rtk', 'tott', 'potm', 'wild', 'show', 'bday', 'rec', 'flash', 'ots', 'fs', 'trail', 'tots', 'toty'];
  const EV_DAYS = 4;
  function evIdx() { return Math.floor(dayKey() / EV_DAYS); }
  function evKey() { return EV_KEYS[evIdx() % EV_KEYS.length]; }
  function evLeftMs() { return (evIdx() + 1) * EV_DAYS * 864e5 - Date.now(); }
  function fmtLeft(ms) {
    ms = Math.max(0, ms);
    const d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4);
    return d ? d + ' d ' + h + ' h' : h ? h + ' h ' + m + ' min' : m + ' min';
  }
  function evSync() { const id = evIdx(); if (!S.ev || S.ev.id !== id) S.ev = { id: id, p: {}, cl: {} }; return S.ev; }
  function evAdd(t, n) { if (!S) return; const e = evSync(); e.p[t] = (e.p[t] || 0) + n; }
  function evObj() {
    const k = evKey();
    return [
      { id: 'e1', t: 'win', n: 5, x: 'Vyhraj 5 zápasov', rw: { coins: 2000 } },
      { id: 'e2', t: 'goal', n: 15, x: 'Streľ 15 gólov', rw: { packs: ['pr_' + k + '_s'] } },
      { id: 'e3', t: 'open', n: 3, x: 'Otvor 3 balíčky', rw: { coins: 3000, pts: 15 } },
      { id: 'e4', t: 'sbc', n: 2, x: 'Splň 2 SBC', rw: { packs: ['pr_' + k + '_p'] } },
      { id: 'e5', t: 'win', n: 20, x: 'Vyhraj 20 zápasov', rw: { packs: ['pickP' + k] } },
      { id: 'e6', t: 'play', n: 40, x: 'Zahraj 40 zápasov', rw: { packs: ['pr_' + k + '_m'], pts: 40 } }
    ];
  }
  // SBC udalosti (zobrazí sa len aktuálna)
  EV_KEYS.forEach(function (k) {
    SBCS.push(mkSbc('ev_' + k, 'Udalosť: ' + (RAR[k] ? RAR[k].n : k), 'Udalosť', 11, [['rating', 82], ['chem', 45]], { packs: ['pr_' + k + '_s'] }, 'w', 'Dostupné len počas udalosti.'));
  });
  function sbcVisible(d) { return d.cat !== 'Udalosť' || d.id === 'ev_' + evKey(); }

  function viewEvent() {
    const k = evKey(), R = RAR[k], e = evSync();
    computeCosts();
    let h = '<div class="u9-box" style="border:1px solid ' + R.b + ';background:linear-gradient(135deg,' + R.a + '55,#101b30)"><div class="row"><div style="font-size:36px">🔥</div><div class="grow"><b style="font-size:17px">' + esc(R.n) + '</b><div class="dim">Udalosť končí o <b id="ev-left" style="color:#ffd76a">' + fmtLeft(evLeftMs()) + '</b></div></div></div>' +
      '<div class="dim" style="margin-top:6px">Počas udalosti sú v ponuke karty ' + esc(R.n) + ', špeciálne balíčky, ciele a SBC. Potom nastúpi ďalšia udalosť.</div>';
    const prev = specialStock(k).slice(-4);
    h += '<div class="cards" style="justify-content:center;gap:8px;margin-top:8px;--u:6.4px">' + prev.map(function (c) { return cardHtml(c, { sz: 'xs' }); }).join('') + '</div></div>';
    h += '<h4>Balíčky udalosti</h4><div class="list">' + ['pr_' + k + '_s', 'pr_' + k + '_p', 'pr_' + k + '_m', 'pickP' + k].filter(function (id) { return PACKBY[id]; }).map(function (id) { return packTile(PACKBY[id], 'c'); }).join('') + '</div>';
    h += '<h4>Ciele udalosti</h4><div class="list">' + evObj().map(function (o) {
      const pr = Math.min(o.n, e.p[o.t] || 0), done = !!e.cl[o.id], can = pr >= o.n && !done;
      return '<div class="packt"><div class="grow"><b>' + esc(o.x) + '</b><div class="bar" style="margin:5px 0"><i style="width:' + Math.round(pr / o.n * 100) + '%;background:#ffd76a"></i></div><div class="dim">' + pr + ' / ' + o.n + ' • ' + esc(rewardText(o.rw)) + '</div></div>' +
        (done ? '<span class="ok">✔</span>' : '<button class="' + (can ? 'pr' : '') + '" ' + (can ? '' : 'disabled') + ' onclick="FM9a(\'evClaim\',\'' + o.id + '\')">Vybrať</button>') + '</div>';
    }).join('') + '</div>';
    h += '<div class="row" style="margin-top:10px"><button class="gd" onclick="FM9a(\'spKey\',\'' + k + '\');FM9a(\'sub\',\'shop\',\'cards\')">Všetky karty udalosti</button><button onclick="FM9a(\'tab\',\'sbc\');FM9a(\'sub\',\'sbc\',\'sbc\')">SBC udalosti</button></div>';
    return h;
  }
  function evClaim(id) {
    const e = evSync();
    const o = evObj().filter(function (x) { return x.id === id; })[0];
    if (!o || e.cl[id] || (e.p[o.t] || 0) < o.n) return '';
    e.cl[id] = 1; gainXp(40); spAdd(60);
    return giveReward(o.rw);
  }

  // ---------- SEZÓNNY PAS ----------
  const SP_DAYS = 28, SP_TIERS = 40, SP_NEED = 400;
  function spId() { return Math.floor(dayKey() / SP_DAYS); }
  function spSync() { if (!S.sp || S.sp.s !== spId()) S.sp = { s: spId(), pts: 0, cl: {} }; return S.sp; }
  function spAdd(n) { if (!S) return; spSync().pts += n; }
  function spLeftMs() { return (spId() + 1) * SP_DAYS * 864e5 - Date.now(); }
  function spTierOf(pts) { return Math.min(SP_TIERS, Math.floor(pts / SP_NEED)); }
  function spReward(t) {
    const rw = { coins: 300 + t * 100 };
    if (t % 2 === 0) rw.packs = [t < 10 ? 'silverP' : t < 20 ? 'goldP' : t < 30 ? 'goldR' : 'goldJP'];
    if (t % 5 === 0) rw.pts = 10 + t;
    if (t % 3 === 1) rw.items = [['kit', 'badge', 'pat', 'col'][t % 4]];
    if (t === 10) rw.packs = ['pick85'];
    if (t === 20) rw.packs = ['pickPtots'];
    if (t === 30) rw.packs = ['pick89'];
    if (t === 40) rw.packs = ['pickPicon', 'pick90'];
    return rw;
  }
  function spClaim(t) {
    const sp = spSync();
    if (t < 1 || t > SP_TIERS || sp.cl[t] || spTierOf(sp.pts) < t) return '';
    sp.cl[t] = 1; gainXp(30);
    return giveReward(spReward(t));
  }
  function viewSeason() {
    const sp = spSync(), tier = spTierOf(sp.pts);
    const cur = sp.pts - tier * SP_NEED;
    let can = 0; for (let t = 1; t <= tier; t++) if (!sp.cl[t]) can++;
    let h = '<div class="u9-box"><div class="row"><div class="grow"><b style="font-size:17px">Sezóna ' + Math.max(1, spId() - 729) + '</b><div class="dim">Končí o <b style="color:#ffd76a">' + fmtLeft(spLeftMs()) + '</b> • body za zápasy, ciele, SBC, turnaje a balíčky</div></div><div style="text-align:right"><b style="font-size:26px;color:#ffd76a">' + tier + '</b><div class="dim">/ ' + SP_TIERS + '</div></div></div>' +
      (tier < SP_TIERS ? '<div class="bar" style="margin-top:8px"><i style="width:' + Math.round(cur / SP_NEED * 100) + '%;background:linear-gradient(90deg,#34e08a,#ffd76a)"></i></div><div class="dim">' + cur + ' / ' + SP_NEED + ' bodov do úrovne ' + (tier + 1) + '</div>' : '<div class="ok">Sezónu si dokončil!</div>') +
      (can ? '<div class="row" style="margin-top:8px"><button class="pr grow" onclick="FM9a(\'spClaimAll\')">Vybrať všetky odmeny (' + can + ')</button></div>' : '') + '</div><div class="list">';
    for (let t = 1; t <= SP_TIERS; t++) {
      const done = !!sp.cl[t], ok = tier >= t;
      h += '<div class="rwl ' + (done ? 'done' : ok ? 'now' : '') + '"><div class="lvc">' + t + '</div><div class="grow">' + esc(rewardText(spReward(t))) + '</div>' + (done ? '<b class="ok">✔</b>' : ok ? '<button class="pr" style="padding:4px 10px" onclick="FM9a(\'spClaim\',' + t + ')">Vybrať</button>' : '<span class="dim">🔒</span>') + '</div>';
    }
    return h + '</div>';
  }

  // ---------- ŠANCE BALÍČKOV A GARANCIA ----------
  const PITY_N = 10;
  function applyPity(d, cards) {
    if (!S) return;
    S.pity = S.pity || { n: 0 };
    if (d.pick || (d.c || 0) < 5000) return;
    const mx = Math.max.apply(null, cards.map(function (c) { return c.o; }));
    const sp = cards.some(function (c) { return RAR[c.r] && RAR[c.r].sp; });
    if (mx >= 86 || sp) { S.pity.n = 0; return; }
    S.pity.n++;
    if (S.pity.n >= PITY_N) {
      let mi = 0; cards.forEach(function (c, i) { if (c.o < cards[mi].o) mi = i; });
      cards[mi] = Math.random() < 0.3 ? drawPromo('any', { min: 84 }, Math.random) : mkBase(drawPlayer(86, 91, 0.3, null, Math.random), true, Math.random);
      S.pity.n = 0;
    }
  }
  function packOdds(d) {
    const N = 500, r = Math.random;
    const th = [80, 84, 86, 88, 90], hit = [0, 0, 0, 0, 0];
    let sp = 0, val = 0, avgBest = 0;
    for (let i = 0; i < N; i++) {
      const cards = simPack(d, r);
      const mx = Math.max.apply(null, cards.map(function (c) { return c.o; }));
      th.forEach(function (t, k) { if (mx >= t) hit[k]++; });
      if (cards.some(function (c) { return RAR[c.r] && RAR[c.r].sp; })) sp++;
      val += d.pick ? Math.max.apply(null, cards.map(cardPrice)) : cards.reduce(function (a, c) { return a + cardPrice(c); }, 0);
      avgBest += mx;
    }
    return { th: th, hit: hit.map(function (x) { return x / N; }), sp: sp / N, val: val / N, best: avgBest / N, n: N };
  }
  function showOdds(id) {
    const d = PACKBY[id]; if (!d) return;
    computeCosts();
    const o = packOdds(d);
    const pct = function (x) { return x < 0.005 ? '<1 %' : Math.round(x * 100) + ' %'; };
    const rows = o.th.map(function (t, i) { return '<div class="rg"><span>Najlepšia karta ' + t + '+</span><b>' + pct(o.hit[i]) + '</b></div>'; }).join('');
    let h = '<h3>' + esc(d.n) + '</h3><div class="dim">' + esc(packDesc(d)) + (d.pick ? ' (vyberieš 1 kartu)' : '') + '</div>' +
      '<div class="dim" style="margin-top:8px">Šance zo simulácie ' + o.n + ' otvorení:</div>' + rows +
      '<div class="rg"><span>Aspoň 1 špeciálna karta</span><b>' + pct(o.sp) + '</b></div>' +
      '<div class="rg"><span>Priemerná najlepšia karta</span><b>' + o.best.toFixed(1) + '</b></div>' +
      '<div class="rg"><span>Priemerná hodnota kariet</span><b>🪙 ' + fc(o.val) + '</b></div>' +
      '<div class="rg"><span>Cena balíčka</span><b>🪙 ' + fc(d.c) + '</b></div>';
    if (!d.pick && (d.c || 0) >= 5000) { S.pity = S.pity || { n: 0 }; h += '<div class="u9-box" style="margin-top:8px;text-align:center">🛡️ <b>Garancia:</b> po ' + PITY_N + ' drahých balíčkoch bez karty 86+ alebo špeciálnej dostaneš aspoň jednu. Teraz: <b>' + S.pity.n + ' / ' + PITY_N + '</b></div>'; }
    h += '<div class="row" style="justify-content:center;margin-top:10px"><button onclick="FM9a(\'closeModal\')">Zavrieť</button></div>';
    setModal(h);
  }
  const EVACT = {
    odds: function (id) { showOdds(id); },
    evClaim: function (id) { const t = evClaim(id); if (t) { persist(); toast('Získané: ' + t); render(); } },
    spClaim: function (t) { const x = spClaim(Number(t)); if (x) { persist(); toast('Získané: ' + x); render(); } },
    spClaimAll: function () {
      const sp = spSync(), tier = spTierOf(sp.pts); const out = [];
      for (let t = 1; t <= tier; t++) if (!sp.cl[t]) { const x = spClaim(t); if (x) out.push(x); }
      persist(); toast(out.length ? 'Vybraté odmeny: ' + out.length : 'Nič na vybratie.'); render();
    }
  };
  let EV_TIMER = null;
  function evStartTimer() {
    if (EV_TIMER) return;
    EV_TIMER = setInterval(function () {
      const el = g('ev-left'); if (el) el.textContent = fmtLeft(evLeftMs());
    }, 30000);
  }
  // ------------------------------------------------------------------
  //  SQUAD BUILDER SHOWDOWN (denná výzva proti AI, karty ostanú)
  // ------------------------------------------------------------------
  const SD = mkSbc('sd', 'Showdown', 'Showdown', 11, [], { coins: 0 }, 'd', '');
  SD.sd = 1; SBCS.push(SD);
  function sdSync() {
    const r = sr('sd|' + dayKey());
    const mx = 62 + Math.floor(r() * 24);           // strop ratingu 62–85
    const ch = 25 + Math.floor(r() * 5) * 10;       // min chémia 25–65
    const ai = mx + 1 + Math.floor(r() * 3);        // AI je o 1–3 vyššie
    SD.req = [['maxrat', mx], ['chem', ch]];
    if (r() < 0.5) SD.req.push(['lg', 2 + Math.floor(r() * 3)]); else SD.req.push(['nat', 2 + Math.floor(r() * 3)]);
    SD.ai = ai; SD.mx = mx;
    SD.desc = 'Zostav tím do ratingu ' + mx + ' a zahraj proti AI (' + ai + '). Karty ti ostanú.';
    const k = Math.min(3, Math.floor((mx - 62) / 8));
    SD.rwW = { coins: 1500 + k * 1500, packs: [['silver', 'gold', 'goldP', 'goldR'][k]], pts: k >= 2 ? 10 : 0 };
    SD.rwD = { coins: 700 + k * 600 };
    SD.rwL = { coins: 250 };
    SD.rw = SD.rwW;
    return SD;
  }
  function sdPlay(cards) {
    const my = teamRating(cards), op = SD.ai;
    const lam = function (a, b) { return Math.max(0.35, 1.35 + (a - b) * 0.09); };
    const pois = function (l) { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; };
    let a = pois(lam(my, op)), b = pois(lam(op, my));
    if (a === b && Math.random() < 0.5) { /* remíza sa počíta ako remíza */ }
    return { a: a, b: b, my: my, op: op };
  }

  // ------------------------------------------------------------------
  //  SBC UI
  // ------------------------------------------------------------------
  function rewardText(rw) {
    const o = [];
    if (rw.coins) o.push('🪙 ' + fc(Math.max(1, Math.round(rw.coins * COINK))));
    if (rw.pts) o.push('💎 ' + rw.pts);
    (rw.packs || []).forEach(function (id) { o.push('📦 ' + (PACKBY[id] || { n: id }).n); });
    (rw.items || []).forEach(function (t) { o.push('🎁 ' + ITYPES[t]); });
    return o.join(' • ');
  }
  function viewSbc() {
    sdSync();
    let h = subBar('sbc', [['sbc', 'SBC úlohy'], ['obj', 'Ciele'], ['ev', '🔥 Udalosť'], ['sp', '🏅 Sezóna']]);
    if (UI.sub.sbc === 'obj') return h + viewObj();
    if (UI.sub.sbc === 'ev') return h + viewEvent();
    if (UI.sub.sbc === 'sp') return h + viewSeason();
    const cats = [];
    SBCS.filter(sbcVisible).forEach(function (d) { if (cats.indexOf(d.cat) < 0) cats.push(d.cat); });
    cats.forEach(function (cat) {
      h += '<h4>' + esc(cat) + '</h4><div class="list">';
      SBCS.filter(function (d) { return d.cat === cat && sbcVisible(d); }).forEach(function (d) {
        const av = sbcAvailable(d) && myLv() >= sbcCatLv(d.cat);
        const repT = { o: 'jednorazové', d: 'raz denne', w: 'raz týždenne', u: 'opakovateľné' }[d.rep];
        h += '<div class="packt" style="opacity:' + (av ? 1 : 0.55) + '"><div class="grow"><b>' + esc(d.n) + '</b> <span class="pill">' + repT + '</span><div class="dim">' + esc(d.desc || '') + ' ' + d.req.map(sbcReqText).join(' • ') + '</div><div class="price">' + esc(rewardText(d.rw)) + '</div></div>' +
          (av ? '<button class="pr" onclick="FM9a(\'sbcOpen\',\'' + d.id + '\')">Otvoriť</button>' : (myLv() < sbcCatLv(d.cat) ? '<span class="dim">🔒 Lv ' + sbcCatLv(d.cat) + '</span>' : '<span class="ok">✔ Splnené</span>')) + '</div>';
      });
      h += '</div>';
    });
    return h;
  }
  function viewObj() {
    let h = '';
    [['d', 'Denné ciele (obnovia sa o polnoci)'], ['w', 'Týždenné ciele'], ['m', 'Míľniky']].forEach(function (sc) {
      h += '<h4>' + sc[1] + '</h4><div class="list">';
      objActive(sc[0]).forEach(function (o) {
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
    { let sl = ''; for (let i = 0; i < d.k; i++) { const c = cards[i]; sl += c ? '<div onclick="FM9a(\'sbcSlot\',' + i + ')">' + cardHtml(c, { sz: 'xs' }) + '</div>' : '<div class="sbcslot" onclick="FM9a(\'sbcSlot\',' + i + ')">+</div>'; } h += '<div class="cards" style="justify-content:center;margin:8px 0;gap:5px">' + sl + '</div><div class="dim" style="text-align:center">Ťukni na pozíciu: vymeň hráča, vráť ho do klubu alebo pridaj nového.</div>'; }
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
    const rep = UI.sbc.slot != null && UI.sbc.slot < UI.sbc.sel.length;
    let h = '<h3>' + (rep ? 'Vymeniť hráča' : 'Pridať hráča') + ' (' + UI.sbc.sel.length + ' / ' + d.k + ')</h3>' + (rep ? '<div class="row" style="margin-bottom:6px"><button onclick="FM9a(\'sbcRm\',' + UI.sbc.sel[UI.sbc.slot] + ')">↩ Vrátiť do klubu</button></div>' : '') + '<div class="row"><div class="grow"><input placeholder="Hľadať…" value="' + esc(UI.sbc.q || '') + '" oninput="FM9a(\'sbcQ\',this.value)"></div><button onclick="FM9a(\'sbcBack\')">Hotovo</button></div><div class="list" style="margin-top:8px">';
    h += list.map(function (c) { const p = DB.byId[c.p]; return '<div class="li" onclick="FM9a(\'sbcPick\',' + c.u + ')">' + cardHtml(c, { sz: 'xs' }) + '<div class="grow"><b>' + esc(p.name) + '</b><div class="dim">' + p.pos + ' • ' + esc(p.club) + ' • ' + esc(LGBY[p.lg].s) + ' • ' + esc(p.nat) + '</div></div><span class="price">' + fc(cardPrice(c)) + '</span></div>'; }).join('');
    h += '</div>';
    UI.modal = h; renderModal();
  }

  // ------------------------------------------------------------------
  //  HRAŤ
  // ------------------------------------------------------------------
  function viewPlay() {
    let h = subBar('play', [['div', 'Divízie'], ['tour', 'Turnaje'], ['draft', 'Draft'], ['fr', 'Priateľský'], ['stat', 'Štatistiky']]);
    const sub = UI.sub.play === 'stats' ? 'stat' : UI.sub.play;
    if (sub === 'div') h += viewDiv();
    else if (sub === 'tour') h += viewTour();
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
      '<div class="dim" style="margin-top:8px">Odmena za výhru: 🪙 ' + fc(i.win) + ' + 12 za gól. Pri postupe: balíček ' + esc((PACKBY[DIVPACK[d.lvl]] || { n: '' }).n) + ', 🪙 ' + fc(Math.round((2000 + (10 - d.lvl) * 1500) * COINK)) + ', 💎 ' + (10 + (10 - d.lvl) * 10) + '. Súperi: rating ~' + Math.round(i.base) + '+.</div>' +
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
  function staticPitch(rows, ti) {
    let idx = 0;
    const rh = rows.map(function (r) {
      const it = r.map(function () {
        const i = idx++, c = ti.cards[i];
        if (!c) return '<div class="sl"><div class="em">' + ti.slots[i] + '</div></div>';
        const per = ti.ch.per[i];
        let pips = '<div class="pips">'; for (let q = 0; q < 3; q++) pips += '<i class="' + (q < per.chem ? 'on' + per.chem : '') + '"></i>'; pips += '</div>';
        return '<div class="sl" style="cursor:default">' + cardHtml(c, { sz: 'xs', pos: ti.slots[i] }) + pips + '<div class="plab ' + (per.ok ? 'c' + per.chem : 'bad') + '">' + ti.slots[i] + (per.bonus ? '+' + per.bonus : '') + '</div></div>';
      });
      return '<div class="prow">' + it.join('') + '</div>';
    });
    return '<div class="pitch2" style="--u:' + pitchU(rows) + 'px">' + pitchLines() + rh.reverse().join('') + '</div>';
  }
  // ------------------------------------------------------------------
  //  ZÁPAS (modal)
  // ------------------------------------------------------------------
  function matchPreview(kind, opp, extra) {
    const mine = kind === 'dr' ? draftTeamInfo() : myTeamInfo();
    if (kind === 'tr') { const e = tourCheck(tourDef(S.tour.id)); if (e) { toast(e, 1); return; } }
    UI.live = { kind: kind, opp: opp, extra: extra || {}, state: 'pre', mine: mine, min: 0, shown: [] };
    renderMatch();
  }
  function teamBox(name, rating, chem, form) {
    return '<div style="flex:1;text-align:center"><b>' + esc(name) + '</b><div class="dim">Rating ' + rating + ' • chémia ' + chem + ' %</div>' + (form ? '<div class="dim">' + form + '</div>' : '') + '</div>';
  }
  function renderMatch() {
    const L = UI.live; if (!L) return;
    const k = L.kind;
    let h = '<div class="row" style="justify-content:space-between">' + teamBox(S.club.name, L.mine.rating, L.mine.ch.pct, k === 'dr' ? S.draft.form : S.form) + '<div style="padding:0 6px">vs</div>' + teamBox(L.opp.name + (L.opp.boss ? ' <span class="bossb">SÚPER</span>' : ''), L.opp.rating, L.opp.chem, L.opp.form) + '</div>';
    if (L.state === 'pre') {
      h += '<div class="row" style="margin-top:14px;justify-content:center"><button class="pr" onclick="FM9a(\'matchGo\',\'live\')">▶ Sledovať zápas</button><button class="gd" onclick="FM9a(\'matchGo\',\'quick\')">⏩ Rýchla simulácia</button></div><div class="row" style="margin-top:8px;justify-content:center"><button onclick="FM9a(\'matchClose\')">Zrušiť</button></div>';
      h += ((k === 'dr' || k === 'tr') ? '<div class="dim" style="text-align:center;margin-top:8px">Vyraďovací zápas – remíza sa rieši penaltami.</div>' : '');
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
    if (L.kind === 'tr') {
      res = tourPlay(L.opp);
      const won = tourApply(res);
      const t = S.tour, def = tourDef(t.id);
      out.txt = won ? (t.stage === 'over' ? 'Turnaj vyhraný!' : 'Postupuješ do ďalšieho kola.') : 'Vypadol si z turnaja.';
      out.next = t.stage === 'over' ? 'Vybrať odmenu' : 'Ďalší zápas';
    } else if (L.kind === 'dr') {
      res = draftPlay(L.opp);
      const won = draftApply(res);
      const d = S.draft;
      out.txt = won ? (d.wins >= 10 ? 'Postúpil si cez všetky kolá!' : 'Postupuješ do ďalšieho kola.') : 'Vypadol si z draftu.';
      if (d.stage === 'over') out.next = 'Vybrať odmenu'; else out.next = 'Ďalší zápas';
      out.draft = true;
    } else if (L.kind === 'fr') {
      res = playMatch(L.opp, {});
      recordStats(res, 'fr');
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
  //  DRAFT – zobrazenie
  // ------------------------------------------------------------------
  function draftPitch(d, sel, small) {
    const slots = slotsOf(d.form), rows = FORMS[d.form];
    const cards = d.picks.slice();
    let target = -1;
    if (sel && d.step <= 10) { target = d.step === 0 ? captainSlot(d, sel) : draftCurSlot(d); if (target >= 0) cards[target] = sel; }
    else target = draftCurSlot(d);
    const coach = d.coach || null;
    const ti = teamInfo(cards, slots, coach);
    const base = teamInfo(d.picks.slice(), slots, coach);
    let idx = 0;
    const rh = rows.map(function (r) {
      const it = r.map(function () {
        const i = idx++, c = cards[i];
        const isT = i === target;
        if (!c) return '<div class="sl' + (isT ? ' dtgt' : '') + '" style="cursor:default"><div class="em">' + slots[i] + '</div></div>';
        const per = ti.ch.per[i];
        const ch0 = base.cards[i] ? base.ch.per[i].chem : 0;
        let pips = '<div class="pips">'; for (let q = 0; q < 3; q++) pips += '<i class="' + (q < per.chem ? 'on' + per.chem : '') + '"></i>'; pips += '</div>';
        const dif = base.cards[i] && per.chem !== ch0 ? '<div class="dlt ' + (per.chem > ch0 ? 'up' : 'dn') + '">' + (per.chem > ch0 ? '▲' : '▼') + '</div>' : '';
        return '<div class="sl' + (isT && sel ? ' dprev' : '') + '" style="cursor:default">' + cardHtml(c, { sz: 'xs', pos: slots[i] }) + pips + '<div class="plab ' + (per.ok ? 'c' + per.chem : 'bad') + '">' + slots[i] + (per.bonus ? '+' + per.bonus : '') + '</div>' + dif + '</div>';
      });
      return '<div class="prow">' + it.join('') + '</div>';
    });
    return { html: '<div class="pitch2" style="--u:' + (small ? Math.round(pitchU(rows) * 6) / 10 : pitchU(rows)) + 'px">' + pitchLines() + rh.reverse().join('') + '</div>', ti: ti, base: base };
  }
  function draftBenchHtml(d) {
    const lab = ['GK', 'DEF', 'MID', 'ATT'];
    return '<div class="u9-box"><h4 style="margin-top:0">Striedačky</h4><div class="cards" style="--u:7.4px;gap:8px;justify-content:center">' + (d.bench || []).map(function (c, i) {
      return c ? '<div class="cwrap">' + cardHtml(c, { sz: 'xs' }) + '<small>' + lab[i] + '</small></div>' : '<div class="cwrap"><div class="benchem">' + lab[i] + '</div></div>';
    }).join('') + '</div></div>';
  }
  function linkInfo(d, c) {
    const p = DB.byId[c.p];
    let cl = 0, nt = 0, lg = 0;
    d.picks.forEach(function (x) { if (!x) return; const q = DB.byId[x.p]; if (q.club === p.club) cl++; if (q.nat === p.nat) nt++; if (q.lg === p.lg) lg++; });
    return { cl: cl, nt: nt, lg: lg };
  }
  function viewDraft() {
    const d = S.draft;
    if (!d && !unlocked('draft')) return lockBox(UNL.draft.n, UNL.draft.lv);
    if (!d) {
      return '<div class="u9-box"><h3>Draft</h3><div class="dim">Vyber si formáciu, kapitána, ďalších 10 hráčov, 4 striedačky a trénera. Pri každom výbere vidíš 5 kariet a môžeš si skúsiť, ako by linkovali s tímom. Potom hráš vyraďovací turnaj. Máš len jeden pokus – po prehre končíš. Čím viac výhier (max. 10), tým lepšia odmena.</div>' +
        '<div class="row" style="margin-top:10px"><button class="pr grow" onclick="FM9a(\'drStart\',\'c\')">Vstúpiť za 🪙 ' + fc(DRAFT_COST) + '</button><button class="gd grow" onclick="FM9a(\'drStart\',\'p\')">Za 💎 ' + DRAFT_PTS + '</button></div></div>' +
        '<div class="u9-box"><h3>Odmeny podľa výhier</h3>' + DRAFT_RW.map(function (r, i) { return '<div class="row dim"><b style="width:26px">' + i + '×</b><span class="grow">' + esc(rewardText(r)) + '</span></div>'; }).join('') + '</div>';
    }
    if (d.stage === 'form') return '<div class="u9-box"><h3>Vyber formáciu</h3><div class="grid2">' + d.forms.map(function (f) { return '<div class="u9-box" style="margin:0;text-align:center"><b>' + f + '</b>' + miniForm(f) + '<button class="pr" style="margin-top:6px" onclick="FM9a(\'drForm\',\'' + f + '\')">Vybrať</button></div>'; }).join('') + '</div></div>';
    if (d.stage === 'pick') {
      const slots = slotsOf(d.form);
      const sel = UI.drSel >= 0 ? d.cands[UI.drSel] : null;
      const bench = d.step >= 11;
      const title = d.step === 0 ? 'Vyber kapitána' : bench ? 'Striedačka ' + (d.step - 10) + ' / 4' : 'Pozícia ' + slots[draftCurSlot(d)];
      const pd = draftPitch(d, bench ? null : sel, true);
      let h = '<div class="u9-box"><div class="row"><div class="grow"><h3 style="margin:0">' + title + '</h3><div class="dim">Výber ' + (d.step + 1) + ' / ' + DR_STEPS + ' • formácia ' + d.form + '</div></div><div style="text-align:right"><b style="font-size:20px">' + pd.base.ch.pct + ' %</b><div class="dim">chémia</div></div></div><div class="bar" style="margin-top:6px"><i style="width:' + Math.round(d.step / DR_STEPS * 100) + '%;background:#34e08a"></i></div></div>';
      h += '<div class="cards" style="justify-content:center;gap:8px;--u:7.6px">' + d.cands.map(function (c, i) {
        let sub = '';
        if (!bench) {
          const t2 = d.picks.slice();
          const tgt = d.step === 0 ? captainSlot(d, c) : draftCurSlot(d);
          if (tgt >= 0) t2[tgt] = c;
          const dc = teamInfo(t2, slots, d.coach || null).ch.pct - pd.base.ch.pct;
          sub = (dc >= 0 ? '+' : '') + dc + ' %' + (d.step === 0 ? ' • ' + DB.byId[c.p].pos : '');
        } else sub = DB.byId[c.p].pos;
        return cardBox(c, { sz: 'sm', click: "FM9a('drSel'," + i + ")", sel: UI.drSel === i, sub: sub });
      }).join('') + '</div>';
      if (sel) {
        const p = DB.byId[sel.p], lk = linkInfo(d, sel);
        h += '<div class="u9-box" style="margin-top:8px"><div class="row"><div class="grow"><b>' + esc(p.name) + '</b> <span class="pill">' + sel.o + '</span><div class="dim">' + p.pos + ' • ' + esc(p.club) + ' • ' + esc(NATN[p.nat] || p.nat) + ' • ' + esc(LGBY[p.lg].n) + '</div></div><button class="gd" onclick="FM9a(\'drConfirm\')">✅ Vybrať</button></div>' +
          (bench ? '' : '<div class="row" style="margin-top:6px;gap:6px;flex-wrap:wrap"><span class="pill">🏟 klub ×' + lk.cl + '</span><span class="pill">🌍 krajina ×' + lk.nt + '</span><span class="pill">🏆 liga ×' + lk.lg + '</span><span class="pill">Chémia: ' + pd.base.ch.pct + ' → <b>' + pd.ti.ch.pct + ' %</b></span></div>') +
          (BOOST[sel.r] ? '<div class="dim" style="margin-top:4px">⚡ ' + esc(boostText(sel.r)) + '</div>' : '') + '</div>';
      } else h += '<div class="dim" style="text-align:center;margin:6px 0">Ťukni na kartu – na ihrisku uvidíš, ako by linkovala. Potom ju vyber.</div>';
      h += pd.html;
      h += draftBenchHtml(d);
      return h;
    }
    if (d.stage === 'coach') {
      const slots = slotsOf(d.form);
      const base = teamInfo(d.picks.slice(), slots, null);
      let h = '<div class="u9-box"><h3>Vyber trénera</h3><div class="dim">Tréner dáva bonus k chémii hráčom z jeho ligy a krajiny. Aktuálna chémia: <b>' + base.ch.pct + ' %</b>.</div></div>';
      h += '<div class="list">' + d.coaches.map(function (c, i) {
        const ti = teamInfo(d.picks.slice(), slots, c);
        const hit = d.picks.filter(function (x) { if (!x) return false; const q = DB.byId[x.p]; return (c.lg && q.lg === c.lg) || (c.nat && q.nat === c.nat); }).length;
        return '<div class="packt"><div style="font-size:34px">🧑‍💼</div><div class="grow"><b>' + esc(c.n) + '</b> <span class="pill">' + (c.t === 3 ? '★★★' : c.t === 2 ? '★★' : '★') + '</span><div class="dim">' + esc(coachText(c)) + '</div><div class="price">Zasiahne ' + hit + ' hráčov • chémia ' + base.ch.pct + ' → ' + ti.ch.pct + ' %</div></div><button class="pr" onclick="FM9a(\'drCoach\',' + i + ')">Vybrať</button></div>';
      }).join('') + '</div>';
      h += draftPitch(d, null, true).html + draftBenchHtml(d);
      return h;
    }
    const ti = draftTeamInfo();
    const pd = draftPitch(d, null);
    let h = '<div class="u9-box"><div class="grid3"><div class="stat"><b>' + ti.rating + '</b><span class="dim">Rating</span></div><div class="stat"><b>' + ti.ch.pct + ' %</b><span class="dim">Chémia</span></div><div class="stat"><b>' + d.wins + ' / 10</b><span class="dim">Výhry</span></div></div>' + (d.coach ? '<div class="dim" style="margin-top:6px;text-align:center">🧑‍💼 Tréner: <b>' + esc(d.coach.n) + '</b> – ' + esc(coachText(d.coach)) + '</div>' : '') + '</div>' + pd.html;
    if (d.bench && d.bench.some(Boolean)) h += draftBenchHtml(d);
    if (d.stage === 'play' && d.opp) {
      h += '<div class="u9-box"><h3>Zápas ' + (d.wins + 1) + ' / 10</h3><div class="row"><div class="grow"><b>' + esc(d.opp.name) + '</b><div class="dim">Rating ' + d.opp.rating + ' • chémia ' + d.opp.chem + ' % • ' + d.opp.form + '</div></div><button class="pr" onclick="FM9a(\'drPlay\')">▶ Hrať</button></div><div class="dim" style="margin-top:6px">Vyraďovací zápas – po prehre draft končí.</div></div>';
    } else if (d.stage === 'over') {
      h += '<div class="u9-box"><h3>' + (d.wins >= 10 ? '🏆 Dokonalý draft!' : 'Draft skončil') + '</h3><div class="dim">Výhry: ' + d.wins + '. Odmena: ' + esc(rewardText(DRAFT_RW[Math.min(10, d.wins)])) + '</div><div class="row" style="margin-top:8px"><button class="gd grow" onclick="FM9a(\'drClaim\')">Vybrať odmenu</button></div></div>';
    }
    if (d.log.length) h += '<div class="u9-box"><h4>Odohrané</h4>' + d.log.map(function (x) { return '<div class="row dim"><span class="grow">' + esc(x.n) + '</span><b class="' + (x.w ? 'ok' : 'bad') + '">' + x.ga + ':' + x.gb + (x.pen ? ' (pen ' + x.pen[0] + ':' + x.pen[1] + ')' : '') + '</b></div>'; }).join('') + '</div>';
    return h;
  }

  // ------------------------------------------------------------------
  //  TURNAJE (UI) + DODATOČNÉ AKCIE
  // ------------------------------------------------------------------
  function viewTour() {
    const lv = lvlOf(S.xp).l;
    const t = S.tour;
    let h = '';
    if (t) {
      const def = tourDef(t.id);
      const ti = myTeamInfo();
      let dots = ''; for (let i = 0; i < def.rounds; i++) dots += '<span class="rd ' + (i < t.wins ? 'w' : (t.stage === 'over' && i === t.wins ? 'l' : i === t.round && t.stage === 'play' ? 'cur' : '')) + '">' + (i + 1) + '</span>';
      h += '<div class="u9-box"><div class="row"><div class="grow"><h3 style="margin:0">' + def.ic + ' ' + esc(def.n) + '</h3><div class="dim">Kolo ' + Math.min(def.rounds, t.wins + (t.stage === 'play' ? 1 : 0)) + ' / ' + def.rounds + '</div></div><div class="stat"><b>' + ti.rating + '</b><span class="dim">Rating</span></div><div class="stat"><b>' + ti.ch.pct + '%</b><span class="dim">Chémia</span></div></div><div style="margin:8px 0">' + dots + '</div>';
      if (t.stage === 'play' && t.opp) {
        h += '<div class="u9-box" style="margin:0"><b>' + esc(t.opp.name) + '</b>' + (t.round === def.rounds - 1 ? '<span class="bossb">FINÁLE</span>' : '') + '<div class="dim">Rating ' + t.opp.rating + ' • chémia ' + t.opp.chem + ' % • ' + t.opp.form + '</div><div class="row" style="margin-top:8px"><button class="pr" onclick="FM9a(\'trPlay\')">⚽ Hrať kolo</button></div><div class="dim" style="margin-top:6px">Vyraďovačka – remíza sa rieši penaltami. Tím môžeš medzi kolami upraviť.</div></div>';
      } else {
        h += '<div class="u9-box" style="margin:0;text-align:center"><h3>' + (t.wins >= def.rounds ? '🏆 Turnaj vyhraný!' : 'Turnaj skončil') + '</h3><div class="dim">Výhry: ' + t.wins + ' / ' + def.rounds + '. Odmena: ' + esc(rewardText(def.rw[Math.min(def.rounds, t.wins)])) + '</div><button class="gd" style="margin-top:8px" onclick="FM9a(\'trClaim\')">Vybrať odmenu</button></div>';
      }
      h += '</div>';
      if (t.log.length) h += '<div class="u9-box"><h4>Odohrané</h4>' + t.log.map(function (x) { return '<div class="row dim"><span class="grow">' + esc(x.n) + '</span><b class="' + (x.w ? 'ok' : 'bad') + '">' + x.ga + ':' + x.gb + (x.pen ? ' (pen ' + x.pen[0] + ':' + x.pen[1] + ')' : '') + '</b></div>'; }).join('') + '</div>';
      return h;
    }
    h += '<div class="dim" style="margin-bottom:8px">Ťažké vyraďovacie turnaje. Za vstup zaplatíš, odmena rastie s počtom vyhratých kôl. Vyhraté turnaje: ' + S.tstat.won + ' • Najlepší výsledok: ' + S.tstat.best + ' výhier.</div><div class="list">';
    TOURS.forEach(function (def) {
      const lk = lv < def.lv;
      const top = def.rw[def.rounds];
      h += '<div class="u9-box' + (lk ? ' lock' : '') + '" style="margin:0"><div class="row"><div style="font-size:30px">' + def.ic + '</div><div class="grow"><b>' + esc(def.n) + '</b>' + (lk ? ' <span class="lkb">🔒 Lv ' + def.lv + '</span>' : '') + '<div class="dim">' + def.rounds + ' kôl • súperi ' + def.o0 + '–' + def.o1 + ' rating' + (def.max ? ' • tím max. ' + def.max : '') + (def.chem ? ' • chémia ' + def.chem + '%+' : '') + '</div><div class="dim">' + esc(def.desc) + '</div><div class="dim">Hlavná cena: ' + esc(rewardText(top)) + '</div></div></div>' +
        '<div class="row" style="margin-top:8px"><button class="pr" ' + (lk ? 'disabled' : '') + ' onclick="FM9a(\'trStart\',\'' + def.id + '\')">Vstup 🪙 ' + fc(def.cost) + '</button>' + (def.pts ? '<button class="gd" ' + (lk ? 'disabled' : '') + ' onclick="FM9a(\'trStart\',\'' + def.id + '\',1)">💎 ' + def.pts + '</button>' : '') + '</div></div>';
    });
    return h + '</div>';
  }

  const ACTX = {
    slotTap: function (k) { slotTap(k); },
    traySel: function () { UI.sel = null; render(); },
    trayPick: function (u) {
      if (!UI.sel) return;
      if (UI.noClick && Date.now() - UI.noClick < 400) return;
      putCard(UI.sel, u); UI.sel = null; render();
    },
    trayRemove: function () { if (!UI.sel) return; setK(UI.sel, 0); fixLineup(); UI.fx = {}; UI.fx[UI.sel] = 1; UI.sel = null; persist(); render(); },
    trayFind: function () {
      if (!UI.sel) return;
      const k = UI.sel; UI.picker = { slot: Number(k.slice(2)), bench: k.charAt(0) === 'B', q: '' }; renderPicker();
    },
    spKey: function (k) { UI.spKey = k; render(); },
    spOpen: function (k, i) { spOpen(k, i); },
    spBuy: function (k, i) { spBuy(k, i); },
    buyItems: function (id) { buyItems(id); },
    rvSkip: function () { rvSkip(); },
    trStart: function (id, pts) {
      const e = tourStart(id, !!pts); if (e) { toast(e, 1); return; }
      persist(); render();
    },
    trPlay: function () { if (S.tour && S.tour.opp) matchPreview('tr', S.tour.opp); },
    trClaim: function () {
      const t = tourClaim(); persist();
      setModal('<h3>Turnaj dokončený</h3><div class="price">' + esc(t) + '</div><div class="dim">Balíčky nájdeš v Obchode → Moje balíčky.</div><div class="row" style="justify-content:center;margin-top:10px"><button class="pr" onclick="FM9a(\'closeModal\')">OK</button></div>'); render();
    }
  };

  // ------------------------------------------------------------------
  //  NOVÁ HRA
  // ------------------------------------------------------------------
  const STARTER = 'GK GK CB CB CB LB RB CDM CM CM CAM LM RM LW RW ST ST ST CB CM LB ST'.split(' ');
  function newGame() {
    S = freshState();
    S.inv = invFresh(S.seed);
    { const rk = sr('kits|' + S.seed), cl = kitClubs(); for (let i = 0; i < 4 && cl.length; i++) { const k = cl[Math.floor(rk() * cl.length)]; if (S.inv.kits.indexOf(k) < 0) S.inv.kits.push(k); } }
    S.teams = [{ n: 'Hlavný tím', form: '', lineup: [], bench: [] }];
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
    form: function (f) { if (!formOpen(f)) { toast('Formácia ' + f + ' sa odomkne na leveli ' + formLv(f) + '.', 1); render(); return; } UI.sel = null; changeFormation(f); persist(); render(); },
    auto: function (m) { if (!S.cards.length) { toast('Nemáš žiadne karty.', 1); return; } autoLineup(m); persist(); render(); },
    clearLineup: function () { UI.sel = null; S.lineup = S.lineup.map(function () { return 0; }); S.bench = S.bench.map(function () { return 0; }); persist(); render(); },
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
      if (lvlOf(S.xp).l < packLv(d)) { toast('Odomkne sa na leveli ' + packLv(d) + '.', 1); return; }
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
        S.st.packs++; objAdd('open', 1); gainXp(5); spAdd(8); n++;
        cards.forEach(function (c) { if (!best || c.o > best.o) best = c; });
      });
      S.inbox = keep; persist();
      toast('Otvorených ' + n + ' balíčkov' + (best ? ', najlepšia karta: ' + DB.byId[best.p].name + ' ' + best.o : '') + '. Karty sú v klube.'); render();
    },
    poGo: function () { poGo(); },
    poSkip: function () { const po = UI.po; if (!po) return; poClear(po); po.stage = po.pick ? 'choose' : 'sum'; renderPO(); },
    poNext: function () { const po = UI.po; if (!po) return; poClear(po); po.rvDone = false; po.i++; if (po.i >= po.cards.length) po.stage = 'sum'; renderPO(); },
    poSum: function () { const po = UI.po; if (!po) return; poClear(po); po.stage = 'sum'; renderPO(); },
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
    poDone: function () { if (UI.po) poClear(UI.po); UI.po = null; UI.modal = null; fixLineup(); persist(); render(); },
    mkDetail: function (i) { mkDetail(i); },
    mkBuy: function (i) {
      const x = (UI.mkRes || [])[i]; if (!x) return;
      const c = buyListing(x.c, x.price);
      if (!c) { toast('Nemáš dosť coinov.', 1); return; }
      persist(); UI.modal = null; toast('Kúpené: ' + DB.byId[x.c.p].name + ' (' + x.c.o + ')'); render();
    },
    mkPage: function (d) { UI.mk.page = Math.max(0, UI.mk.page + d); render(); },
    sbcOpen: function (id) { const d0 = SBCS.filter(function (x) { return x.id === id; })[0]; if (d0 && myLv() < sbcCatLv(d0.cat)) { toast('Táto kategória SBC sa odomkne na leveli ' + sbcCatLv(d0.cat) + '.', 1); return; } UI.sbc = { id: id, sel: [], incl: false, q: '' }; renderSbc(); },
    sbcAdd: function () { UI.sbc.slot = null; UI.sbc.view = 'pick'; renderSbcPick(); },
    sbcSlot: function (i) { UI.sbc.slot = Number(i); UI.sbc.view = 'pick'; renderSbcPick(); },
    sbcBack: function () { UI.sbc.view = ''; renderSbc(); },
    sbcQ: function (v) { UI.sbc.q = v; renderSbcPick(); const el = document.querySelector('#u9-modal input'); if (el) { el.focus(); const l = el.value.length; try { el.setSelectionRange(l, l); } catch (e) { } } },
    sbcPick: function (u) { const d = sbcDef(); if (UI.sbc.slot != null && UI.sbc.slot < UI.sbc.sel.length) { UI.sbc.sel[UI.sbc.slot] = u; UI.sbc.slot = null; UI.sbc.view = ''; renderSbc(); return; } if (UI.sbc.sel.length >= d.k) { toast('Už máš ' + d.k + ' hráčov.', 1); return; } UI.sbc.sel.push(u); if (UI.sbc.sel.length >= d.k) { UI.sbc.view = ''; renderSbc(); } else renderSbcPick(); },
    sbcRm: function (u) { UI.sbc.slot = null; UI.sbc.view = ''; UI.sbc.sel = UI.sbc.sel.filter(function (x) { return x !== u; }); renderSbc(); },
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
      if (d.sd) {
        const m = sdPlay(cards), w = m.a > m.b, dr = m.a === m.b;
        sbcDone(d); S.st.sbc++; objAdd('sbc', 1); objAdd('play', 1); if (w) objAdd('win', 1); spAdd(w ? 60 : 30); gainXp(w ? 150 : 60);
        const txt = giveReward(w ? d.rwW : dr ? d.rwD : d.rwL);
        persist(); UI.sbc = null; UI.modal = null;
        setModal('<h3>' + (w ? 'Výhra!' : dr ? 'Remíza' : 'Prehra') + '</h3><div style="font-size:28px;margin:6px 0">' + m.a + ' : ' + m.b + '</div><div class="dim">Tvoj tím ' + m.my + ' vs AI ' + m.op + '</div><div class="price" style="margin:8px 0">Získal si: ' + esc(txt) + '</div><div class="row" style="justify-content:center"><button class="pr" onclick="FM9a(\'closeModal\')">OK</button></div>');
        render(); return;
      }
      if (cards.some(function (c) { return c.o >= 84; }) && !confirmBox('V tíme máš kartu 84+. Naozaj odovzdať?')) return;
      removeCards(cards.map(function (c) { return c.u; }));
      sbcDone(d); S.st.sbc++; objAdd('sbc', 1); spAdd(d.cat === 'Marquee' ? 150 : 60); gainXp(d.cat === 'Marquee' ? 600 : d.cat === 'Denné' ? 80 : 150);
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
      else if (kind === 'tr') { if (S.tour && S.tour.stage === 'over') ACT.trClaim(); else if (S.tour && S.tour.opp) matchPreview('tr', S.tour.opp); }
      else if (kind === 'dr') { if (S.draft && S.draft.stage === 'over') ACT.drClaim(); else if (S.draft && S.draft.opp) matchPreview('dr', S.draft.opp); }
    },
    drStart: function (c) {
      if (!unlocked('draft')) { toast('Draft sa odomkne na leveli ' + UNL.draft.lv + '.', 1); return; }
      const e = draftStart(c === 'p');
      if (e) { toast(e, 1); return; }
      persist(); render();
    },
    drForm: function (f) { draftChoose(f); persist(); render(); },
    drSel: function (i) { UI.drSel = (UI.drSel === Number(i)) ? -1 : Number(i); render(); },
    drConfirm: function () { if (UI.drSel < 0) return; draftPick(UI.drSel); persist(); render(); },
    drCoach: function (i) { draftCoach(Number(i)); persist(); render(); },
    drPick: function (i) { draftPick(i); persist(); render(); },
    drPlay: function () { if (S.draft && S.draft.opp) matchPreview('dr', S.draft.opp); },
    drClaim: function () {
      const t = draftClaim(); persist();
      setModal('<h3>Draft dokončený</h3><div class="price">' + esc(t) + '</div><div class="dim">Balíčky nájdeš v Obchode → Moje balíčky.</div><div class="row" style="justify-content:center;margin-top:10px"><button class="pr" onclick="FM9a(\'closeModal\')">OK</button></div>'); render();
    }
  };
  Object.assign(ACT, ACTX, TEAMACT, CLUBACT, TLACT, EVACT);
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
    ensureRoot(); dndInstall(); tlStartTimer(); evStartTimer();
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
    dbg: { draftStart: draftStart, draftChoose: draftChoose, draftPick: draftPick, draftCoach: draftCoach, draftPlay: draftPlay, draftApply: draftApply, draftTeamInfo: draftTeamInfo, draftClaim: draftClaim, myTeamInfo: myTeamInfo, simDiv: function () { const o = divOpp(); const ti = myTeamInfo(); const A = { name: 'a', lines: ti.lines, scorers: scorersFromCards(ti) }; const B = { name: o.name, lines: o.lines, scorers: scorersFromOpp(o) }; return { r: simulate(A, B, {}), orat: o.rating, rat: ti.rating }; }, gainXp: gainXp, lvlOf: lvlOf, levelReward: levelReward, TOURS: TOURS, tourDef: tourDef, specialStock: specialStock, clubKit: clubKit, avatarSvg: avatarSvg, chemCalc: chemCalc, BOOST: BOOST, ITEM_PACKS: ITEM_PACKS, PACKBY: PACKBY, giveItem: giveItem, packLv: packLv, sbcEval: sbcEval, sbcAutoFn: sbcAuto, teamRating: teamRating, chemCalc: chemCalc, DB: DB, get S() { return S; }, UI: UI, PACKS: PACKS, SBCS: SBCS, cardPrice: cardPrice, ev: function (id) { computeCosts(); return PACKBY[id]; } }
  };
  setInterval(bootTick, 200);
})();
