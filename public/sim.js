/* Iron Circuit — shared race simulation.
   Runs authoritative on the LAN server (Node) and provides track data to the browser client. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.IronSim = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrapA = a => { while (a > PI) a -= TAU; while (a < -PI) a += TAU; return a; };
const rnd = (a, b) => a + Math.random() * (b - a);
function mulberry(seed) {
  return function () {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const C = {
  LAPS: 3, N: 1200, HALF_W: 11, CAR_R: 1.5, BASE_MAX: 36, KMH: 4.2, ACC_FADE: 1.5,   // ACC_FADE: acceleration fades with speed, so a strong start matters out of slow corners
  A_LAT: 20,   // sideways grip (m/s²) at grip 1: above v² / r the car runs wide (understeer); grip and drift change it
  TURRET_ARC: 75 * PI / 180, PITCH_MIN: -10 * PI / 180, PITCH_MAX: 10 * PI / 180, GUN_Y: 2.04, ARM_DELAY: 5, RESPAWN_DELAY: 2.5, MAX_CARS: 6, FINISH_GRACE: 45,
  ARENA_TIME: 180, ARENA_KILLS: 10, ARENA_PTS: 100, ARENA_ARM: 0,
  // arena points: the fatal blow takes the kill; anyone else who did real damage in the 10 s before gets an assist
  PTS_KILL: 10, PTS_ASSIST: 5, PTS_DMG: 50, PTS_SUI: 10, ASSIST_MIN: 20, ASSIST_T: 10,
  // king of the hill: 1 point per second alone in the zone (nobody scores while it is contested), 5 per kill
  HILL_PTS: 100, HILL_KILL: 5, HILL_R: 13, HILL_MOVE: 40,
  // survival: shared lives, one more per wave cleared; waves grow by one car and get tougher
  SURV_LIVES: 3, SURV_BREAK: 6,
  // elimination race: the last car is eliminated every ELIM_T seconds; race events: rain, fire, crate
  ELIM_T: 25, EV_RAIN: 35, EV_FIRE: 25, EV_CRATE: 40, RAIN_GRIP: 0.72, FIRE_DPS: 9,
  OVERHEAT: 1.5, ROCKETS_START: 4, ROCKETS_MAX: 8, ROCKETS_PAD: 3,
  BALL_TIME: 180, BALL_R: 2,
  CRASH_K: 0.0625, CRASH_MAX: 40   // crash damage per unit of impact energy, and its cap per car per crash
};
// AI skill. speed: share of the car's top speed (never above it); acc: aim; aggr: how often it attacks;
// dmg: damage it does to humans; fov: half-angle it watches ahead while driving (rad); react: seconds
// between seeing a car and opening fire; corner: how much it slows in bends (lower = later braking);
// line: how well it takes the inside of bends; slip: driving mistakes; turret: turret speed;
// glance: how willing it is to look back (and drive blind) at a car behind; ahead: holding back when far in front
const DIFFS = {
  recrue:  { lat: 0.55, strip: 0, speed: 0.9, rs: 0.84,  acc: 0.35, aggr: 0.55, dmg: 0.75, fov: 0.8,  react: 0.75, corner: 0.42, line: 0.25, slip: 1,    turret: 0.7,  glance: 0.12, ahead: 0.9 },
  detenu:  { lat: 0.75, strip: 0.4, speed: 0.96, rs: 0.93, acc: 0.6,  aggr: 0.8,  dmg: 0.9,  fov: 0.95, react: 0.45, corner: 0.35, line: 0.65, slip: 0.35, turret: 0.85, glance: 0.3,  ahead: 0.93 },
  legende: { lat: 0.97, strip: 0.85, speed: 1.0, rs: 1,  acc: 0.85, aggr: 1.0,  dmg: 1.0,  fov: 1.1,  react: 0.25, corner: 0.29, line: 1,    slip: 0,    turret: 1,    glance: 0.5,  ahead: 0.97 }
};
// AI personalities: each AI car gets one, so a race has hunters, racers, saboteurs and brutes
const AI_STYLES = {
  chasseur: { hunt: 1.5, aggr: 1.3, fov: 1.1, react: 0.85, glance: 1.6, line: 0.85, rear: 1,   ram: 0 },
  pilote:   { hunt: 0.4, aggr: 0.6, fov: 0.9, react: 1.1,  glance: 0.4, line: 1.25, rear: 0.7, ram: 0, ahead: 1 },
  saboteur: { hunt: 1,   aggr: 0.9, fov: 1,   react: 1,    glance: 0.8, line: 1,    rear: 2.6, ram: 0 },
  brute:    { hunt: 1.2, aggr: 1,   fov: 0.95, react: 1.15, glance: 0.6, line: 0.7,  rear: 1,   ram: 1 }
};
const AI_STYLE_LIST = Object.keys(AI_STYLES);
// a human with the chase camera sees at most 100° to each side of the car: the AI's turret keeps to that too
const AI_AIM_ARC = 1.75;
// race tracks: closed Catmull-Rom loops (control points in metres)
const TRACKS = {
  ardoise: { name: 'Fort-Ardoise', desc: 'Le circuit d’origine, équilibré.', ctrl: null },
  docks:   { name: 'Les Docks',    desc: 'Longues lignes droites et épingles serrées : la vitesse de pointe compte.',
    ctrl: [[-80,0],[80,0],[200,0],[260,30],[270,90],[230,130],[150,130],[100,160],[100,215],[150,245],[230,250],[270,300],[240,360],[140,370],[30,360],[-60,330],[-110,280],[-180,270],[-240,230],[-250,150],[-210,100],[-222,45],[-180,5]] },
  canyon:  { name: 'Le Canyon',    desc: 'Une route de montagne en lacets : huit épingles serrées, l’adhérence et la relance paient. Deux échappatoires tout droit, par l’extérieur des épingles.', laps: 2,
    ctrl: [[-72,0],[24,0],[88,0],[136,5],[160,24],[204,24],[226,28],[239,51],[226,75],[204,78],[160,78],[138,82],[125,106],[138,129],[160,133],[204,133],[226,136],[239,160],[226,184],[204,187],[160,187],[138,191],[125,214],[138,238],[164,242],[212,245],[246,266],[240,302],[160,320],[64,322],[-24,312],[-84,302],[-162,302],[-175,278],[-162,255],[-140,251],[-96,251],[-74,248],[-61,224],[-74,200],[-96,197],[-140,197],[-162,193],[-175,170],[-162,146],[-136,142],[-80,136],[-76,60],[-120,50],[-150,24],[-142,0],[-112,-3]] },
  fourneaux: { name: 'Les Hauts-Fourneaux', desc: 'Du relief : une bosse, des montées et des descentes, un pont au-dessus de la piste, un tunnel et un raccourci qui saute la colline.',
    ctrl: [[51,-280],[-51,-280],[-136,-280],[-191,-255],[-212,-200],[-196,-144],[-153,-102],[-94,-68],[-42,-34],[0,0],[51,42],[110,94],[149,153],[140,212],[100,250],[45,268],[0,300],[-40,345],[-100,350],[-150,310],[-160,240],[-136,170],[-94,102],[-47,47],[0,0],[51,-47],[110,-102],[149,-166],[140,-230],[102,-268]],
    // height along the track: [sample, metres], eased between keys (a tight one makes a hump you take off from)
    hills: [[0, 0], [276, 0], [284, 0.4], [296, 2.6, 'l'], [310, 0.4, 'l'], [318, 0], [420, 0], [465, 3.2], [515, 0], [790, 0], [835, 5.5], [860, 5.5], [880, 4], [930, 10], [985, 10], [1075, 0]],
    tunnel: [160, 240], drums: [[44, 4], [62, -4], [80, 4]], pads: [130, 345, 470, 600, 945, 1110] },
  raffinerie: { name: 'La Raffinerie', desc: 'Rapide, avec du relief : une bosse au départ, une montée vers une chicane perchée sur les cuves, une descente raide, un tunnel sous les tuyaux et un raccourci.',
    ctrl: [[-100,0],[60,0],[160,5],[225,45],[245,115],[215,170],[240,225],[210,280],[130,300],[40,290],[-20,250],[-30,190],[-80,160],[-150,190],[-200,250],[-260,240],[-290,180],[-270,110],[-220,60],[-170,15]],
    hills: [[0, 0], [100, 0], [110, 0.4], [122, 2.6, 'l'], [134, 0.4, 'l'], [142, 0], [170, 0], [300, 7], [440, 7], [456, 6, 'l'], [520, 0.5], [540, 0], [1200, 0]],
    tunnel: [1065, 1130], drums: [[600, 5], [615, -5]], pads: [60, 380, 640, 760, 930, 1170] },
  carriere: { name: 'La Carrière', desc: 'On part d’un plateau, on plonge au fond de la carrière (bosse et tunnel dans la roche), puis on remonte par une longue côte.',
    ctrl: [[-80,0],[60,0],[183,-25],[240,-60],[265,-140],[224,-193],[150,-230],[109,-172],[67,-150],[-30,-120],[-80,-143],[-150,-230],[-249,-217],[-273,-185],[-270,-90],[-230,-44],[-150,0]],
    hills: [[0, 6], [200, 6], [330, 0], [500, 0], [508, 0.4], [520, 2.6, 'l'], [532, 0.4, 'l'], [540, 0], [705, 0], [800, 9], [960, 9], [1080, 6], [1200, 6]],
    tunnel: [590, 690], drums: [[390, 5], [410, -5], [430, 5]], pads: [120, 300, 450, 760, 900, 1110] },
  aerodrome: { name: 'L’Aérodrome', desc: 'Rapide et coulé, sur un ancien aérodrome : des enchaînements en montée, un long plateau et une descente. Deux itinéraires dans le dernier secteur : le S par l’est, ou la colline à l’ouest, qu’on monte en lacets et dont on décolle au sommet.',
    ctrl: [[-150,-250],[0,-255],[110,-250],[200,-225],[245,-160],[235,-70],[265,0],[225,70],[255,135],[215,195],[130,240],[0,250],[-110,245],[-180,215],[-205,150],[-160,90],[-80,50],[-30,-20],[-80,-100],[-190,-120],[-255,-180],[-240,-240]],
    hills: [[0,0],[300,0],[460,8],[700,8],[760,6.5],[860,0],[1200,0]] },
  port: { name: 'Le Port', desc: 'Circuit urbain : une montée en virage vers la place haute, une descente en lacets, un long tunnel le long des quais et un raccourci par les escaliers de la vieille ville.',
    ctrl: [[-230,0],[-60,0],[10,20],[50,80],[110,130],[190,135],[240,100],[250,40],[290,-10],[300,-70],[255,-100],[200,-75],[120,-80],[20,-90],[-60,-80],[-110,-110],[-160,-150],[-230,-140],[-290,-90],[-290,-30]],
    hills: [[0,0],[110,0],[330,9],[430,9],[560,1],[600,0],[1200,0]], tunnel: [700,830] },
  plateau: { name: 'Le Plateau', desc: 'Une très longue ligne droite, un grand virage en montée, puis deux itinéraires au dernier secteur : les chicanes, ou le grand tour par la crête à l’extérieur (plus long mais plus rapide, on y décolle).',
    ctrl: [[-200,0],[150,0],[230,20],[250,80],[200,130],[150,170],[180,240],[150,300],[60,300],[0,250],[-40,190],[-110,200],[-170,260],[-250,250],[-280,180],[-250,120],[-290,60],[-270,10]],
    hills: [[0,0],[290,0],[450,7],[560,7],[680,0],[1200,0]] },
  karting: { name: 'Le Karting', desc: 'Un circuit en 8 : on monte vers le pont et on passe au-dessus de sa propre piste. Dans la boucle ouest, deux itinéraires : le grand tour rapide par l’extérieur, ou le slalom par l’intérieur (épingle et enchaînements serrés).',
    ctrl: [[220,-32],[220,48],[212,120],[184,164],[140,172],[108,140],[72,88],[0,0],[-64,-76],[-120,-136],[-200,-152],[-260,-108],[-272,-32],[-256,72],[-204,142],[-120,152],[-60,76],[0,0],[60,-76],[104,-128],[160,-160],[208,-136],[224,-88]],
    hills: [[0,0],[200,0],[290,6.5],[360,6.5],[440,0],[540,0],[600,3],[700,3],[770,0],[1000,0],[1080,3.5],[1130,3.5],[1150,2.6,'l'],[1172,0.3,'l'],[1195,0],[1200,0]],
    pads: [60, 200, 620, 960, 1040, 1150] },
  corniche: { name: 'La Corniche', desc: 'Une route de falaise : longue ligne droite de départ, un enchaînement de S serrés qui grimpe, une grande courbe perchée au sommet, puis une descente rapide qui finit en crochet.',
    ctrl: [[150,60],[0,60],[-120,60],[-190,40],[-205,-10],[-175,-45],[-190,-95],[-160,-140],[-100,-160],[-55,-185],[-50,-235],[-10,-260],[25,-230],[30,-185],[70,-170],[140,-210],[220,-260],[285,-310],[340,-305],[365,-260],[345,-205],[290,-150],[240,-100],[235,-40],[270,20],[285,70],[250,100],[200,85]],
    hills: [[0,0],[300,0],[420,4],[560,9],[800,9],[1000,1],[1060,0],[1200,0]] },
  echangeur: { name: 'L’Échangeur', desc: 'Un échangeur routier qui se croise : après le départ on passe sous le pont, on remonte par la boucle et on repasse au-dessus de sa propre piste. Au retour, un grand tremplin envoie les voitures en l’air.',
    ctrl: [[-180,10],[-90,5],[0,0],[70,-5],[120,15],[150,70],[140,130],[95,150],[55,120],[30,60],[0,0],[-15,-60],[-40,-110],[-100,-140],[-190,-180],[-240,-230],[-250,-300],[-280,-320],[-310,-300],[-310,-240],[-305,-150],[-295,-60],[-280,0],[-240,15]],
    // under the bridge at 138, over it at 506; the ramp on the way back down: a lip at 959, a long landing slope after it
    hills: [[0,0],[180,0],[360,7],[560,7],[700,4],[860,10],[945,10],[959,13.5,'l'],[1044,0.6,'l'],[1070,0],[1200,0]] },
  grandprix: { name: 'Le Grand Circuit', open: true, laps: 2, bound: 70,
    desc: 'Le plus long : un vrai circuit de Grand Prix, semi-ouvert. Pas de murs : sortir de la route ralentit dans l’herbe, le lac et le ravin détruisent la voiture. Deux itinéraires dans la grande ligne droite (la piste ou la voie des stands), un chemin de service qui coupe la boucle et un raccourci dans le S.',
    ctrl: [[-199,-315],[-157,-399],[-63,-556],[-10,-635],[42,-656],[95,-640],[126,-588],[168,-514],[197,-475],[229,-436],[263,-409],[278,-402],[299,-415],[320,-427],[352,-409],[378,-357],[386,-315],[368,-283],[284,-173],[158,-10],[126,2],[74,2],[37,-3],[-31,0],[-73,21],[-126,58],[-173,105],[-194,100],[-210,53],[-229,16],[-252,16],[-273,58],[-283,147],[-262,173],[-105,315],[74,483],[116,502],[152,494],[163,462],[166,420],[179,394],[210,383],[242,399],[247,441],[221,499],[189,557],[137,604],[74,623],[-52,635],[-210,650],[-262,635],[-294,599],[-315,525],[-336,420],[-346,284],[-357,242],[-380,200],[-378,147],[-359,95],[-362,42],[-388,0],[-397,-31],[-383,-68],[-346,-89],[-304,-115],[-262,-189]],
    hills: [[0,0],[150,0],[420,0],[470,0],[540,2],[620,7],[650,7.5],[770,7.5],[800,6],[850,4],[870,4.3,'l'],[882,2.4,'l'],[930,0.5],[960,0],[1030,3],[1080,3],[1130,0],[1200,0]],
    cuts: [[175, 402, 1, { wide: true, via: [[270,-388],[312,-320],[300,-280],[240,-266],[292,-224],[222,-196],[262,-148],[204,-112],[162,-66],[143,-46],[118,-36]], posts: [0.6, 0.67, 0.74, 0.81], prof: [[0.08, 0], [0.3, 5, 's'], [0.45, 5.2], [0.55, 0, 's']] }], [1078, 1136, 0.8, { posts: [0.25, 0.42, 0.58, 0.75] }], [872, 958, 1, { via: [[-270, 575]] }]],
    water: [[[-110,-670],[-30,-679],[50,-682],[120,-674],[180,-655],[226,-634],[275,-664],[230,-740],[90,-780],[-60,-770],[-140,-730]]],
    voids: [[[412,-430],[414,-370],[413,-310],[400,-262],[440,-228],[492,-290],[497,-390],[462,-452]]],
    pads: [80, 300, 560, 760, 900, 1060] }
};
const CTRL = [[-60,0],[60,0],[137,-20],[200,20],[220,70],[200,120],[150,135],[110,170],[124,241],[185,260],[209,311],[145,360],[97,327],[20,320],[-10,260],[-60,230],[-75,218],[-170,220],[-190,160],[-160,100],[-180,50],[-150,5]];
const COLORS = [0xff6a1a, 0x2f6fd6, 0xd8b02a, 0x2a9e6a, 0xc23a4a, 0x8a5ad8];
// ---------- loadouts: car, turret, rockets, paint ----------
const PALETTE = [0xff6a1a, 0x2f6fd6, 0xd8b02a, 0x2a9e6a, 0xc23a4a, 0x8a5ad8, 0xd9d6cf, 0x34373d,
  0xe0559a, 0x23b5c4, 0x8fc23a, 0x7a1f2e, 0xa8743a, 0x24305e, 0x5e6b3a, 0xf2e14c, 0x6fd3a8, 0x9aa3ad];
const COLOR_NAMES = ['Orange', 'Bleu', 'Or', 'Vert', 'Rouge', 'Violet', 'Os', 'Graphite',
  'Rose', 'Cyan', 'Citron vert', 'Bordeaux', 'Bronze', 'Marine', 'Kaki', 'Jaune', 'Menthe', 'Acier'];
// any 24-bit colour is allowed (custom paint), the palette is only the shortcuts
const okColor = v => Number.isInteger(v) && v >= 0 && v <= 0xffffff;
// spd: top speed · acc: acceleration · steer: turning · grip: sideways grip · mass: weight in crashes
// Every car pays for its strength: no car is best on a lap, it depends on how you drive.
// wmod: what the car does to its weapons. One strength, one weakness each, so no car shoots best overall:
// dmg/rate/heat/turn/range multiply the primary's damage, fire rate, heat per shot, turret speed and bullet
// speed (= range); ammo adds to the secondary's ammo (start and cap); sdmg multiplies the secondary's blast.
// ATOUTS: nine strengths in three families (driving, weapons, turbo). Every strength belongs to two cars:
// one has it as its main strength (★, the best in the game), the other as a secondary one; and every car
// has two weaknesses, all different from its strengths. Anything else stays at the average, so a car's
// character is exactly its strengths and weaknesses.
// main / sec / weak: the value of the stat for a main strength, a secondary one and a weakness
const ATOUTS = {
  spd:     { name: 'Pointe',             fam: 'pilotage', base: 1,   main: 1.025, sec: 1.01, weak: 0.983 },
  acc:     { name: 'Relance',            fam: 'pilotage', base: 1,   main: 1.5, sec: 1.18, weak: 0.88 },
  grip:    { name: 'Adhérence',          fam: 'pilotage', base: 1,   main: 1.36, sec: 1.14, weak: 0.88 },
  armor:   { name: 'Blindage',           fam: 'armes',    base: 100, main: 140, sec: 112, weak: 88 },
  dmg:     { name: 'Puissance de feu',   fam: 'armes',    base: 1,   main: 1.12, sec: 1.05, weak: 0.9 },
  rate:    { name: 'Cadence de tir',     fam: 'armes',    base: 1,   main: 1.4, sec: 1.12, weak: 0.9 },
  tCharge: { name: 'Recharge du turbo',  fam: 'turbo',    base: 1,   main: 1.45, sec: 1.25, weak: 0.8 },
  tDur:    { name: 'Endurance du turbo', fam: 'turbo',    base: 1,   main: 1.45, sec: 1.25, weak: 0.8 },
  tPush:   { name: 'Poussée du turbo',   fam: 'turbo',    base: 1,   main: 1.5, sec: 1.25, weak: 0.8 }
};
const ATOUT_FAM = { pilotage: 'Pilotage', armes: 'Armes', turbo: 'Turbo' };
// lean: what the car is built for (driving or fighting); mass is not a strength: it is the car's build
const CAR_KIT = {
  prowler:     { main: 'rate',    sec: 'tDur',    weak: ['tPush', 'armor'],   lean: 'armes',    mass: 1 },
  scout:       { main: 'acc',     sec: 'rate',    weak: ['spd', 'armor'],     lean: 'pilotage', mass: 0.85 },
  interceptor: { main: 'spd',     sec: 'dmg',     weak: ['acc', 'grip'],      lean: 'pilotage', mass: 0.95 },
  drifter:     { main: 'grip',    sec: 'tCharge', weak: ['dmg', 'tDur'],     lean: 'pilotage', mass: 0.9 },
  ram:         { main: 'tPush',   sec: 'grip',    weak: ['spd', 'rate'],      lean: 'armes',    mass: 1.25 },
  heavy:       { main: 'armor',   sec: 'tPush',   weak: ['spd', 'tCharge'],  lean: 'armes',    mass: 1.4 },
  hornet:      { main: 'tCharge', sec: 'acc',     weak: ['armor', 'dmg'],     lean: 'pilotage', mass: 0.8 },
  comet:       { main: 'tDur',    sec: 'spd',     weak: ['acc', 'rate'],      lean: 'pilotage', mass: 0.95 },
  howitzer:    { main: 'dmg',     sec: 'armor',   weak: ['grip', 'tCharge'],  lean: 'armes',    mass: 1.3 }
};
// per-car fine tuning on top of the table (balance), multiplied in: { stat: factor }
const CAR_TUNE = {};
const kitVal = (car, k) => {
  const K = CAR_KIT[car], A = ATOUTS[k];
  const v = K.main === k ? A.main : K.sec === k ? A.sec : K.weak.includes(k) ? A.weak : A.base;
  return v * ((CAR_TUNE[car] || {})[k] || 1);
};
const CAR_TRAITS = {};   // (the old one-car driving traits; the turbo strengths replaced them)
const CAR_INFO = {
  prowler:     { name: 'Rôdeur',     desc: 'Le mitrailleur : la plus forte cadence de tir et un turbo qui dure, mais un turbo qui pousse peu et un blindage léger.' },
  scout:       { name: 'Furet',      desc: 'Léger et nerveux : la meilleure relance et une bonne cadence, mais peu blindé et court en pointe.' },
  interceptor: { name: 'Faucon',     desc: 'La plus haute vitesse de pointe et des tirs qui frappent fort, mais lent à relancer et peu accrocheur.' },
  drifter:     { name: 'Anguille',   desc: 'Colle à la route comme aucune autre et recharge vite son turbo, mais son turbo dure peu et elle tire moins fort.' },
  ram:         { name: 'Bélier',     desc: 'Le turbo qui pousse le plus fort, des chenilles qui accrochent, fait pour éperonner ; mais lent en pointe et tire lentement.' },
  heavy:       { name: 'Mastodonte', desc: 'Le plus blindé, avec un turbo puissant, mais lent en pointe et son turbo se recharge lentement.' },
  hornet:      { name: 'Frelon',     desc: 'Le turbo qui se recharge le plus vite et une bonne relance, mais fragile et ses tirs portent peu.' },
  comet:       { name: 'Comète',     desc: 'Le turbo qui dure le plus et une bonne pointe, mais lente à relancer et tire lentement.' },
  howitzer:    { name: 'Obusier',    desc: 'La plus grosse puissance de feu et un bon blindage, mais il accroche peu et son turbo se recharge lentement.' }
};
const CAR_EXTRA = { ram: { ramK: 0.2, ramHit: 1.15 } };   // the Bélier's blade: takes less from its own rams, hits harder
const CARS = {};
for (const k in CAR_KIT) {
  const K = CAR_KIT[k];
  CARS[k] = Object.assign({ name: CAR_INFO[k].name, desc: CAR_INFO[k].desc, spd: kitVal(k, 'spd'), armor: Math.round(kitVal(k, 'armor')), steer: 1, acc: kitVal(k, 'acc'), grip: kitVal(k, 'grip'), mass: K.mass,
    tCharge: kitVal(k, 'tCharge'), tDur: kitVal(k, 'tDur'), tPush: kitVal(k, 'tPush'), wmod: { dmg: kitVal(k, 'dmg'), rate: kitVal(k, 'rate') }, kit: K }, CAR_EXTRA[k] || {});
}
// rebuild after a change to ATOUTS / CAR_TUNE (balance studies)
function refreshCars() { for (const k in CARS) { const c = CARS[k]; Object.assign(c, { spd: kitVal(k, 'spd'), armor: Math.round(kitVal(k, 'armor')), acc: kitVal(k, 'acc'), grip: kitVal(k, 'grip'), tCharge: kitVal(k, 'tCharge'), tDur: kitVal(k, 'tDur'), tPush: kitVal(k, 'tPush') }); c.wmod.dmg = kitVal(k, 'dmg'); c.wmod.rate = kitVal(k, 'rate'); } }
// PRIMARY (turret, left click, heats up): damage first.
// rate: shots/s · dmg per bullet · heat per shot · pellets per shot · spread (rad) · bullet speed · life (s) · turret turn rate (rad/s)
// w: weight class (0 light, 1 medium, 2 heavy: slows the car, more so a light one) · mount: how it aims
//   turret: follows the mouse over ±75° · dome: 360° · fixed: on the bonnet, aims with the car (a little help: ±8°)
// kind: bullet (default) · beam (instant laser) · grenade (lobbed, bounces) · flame (short, sets cars on fire)
const MOUNTS = { turret: 'Tourelle ±75°', dome: 'Dôme 360°', fixed: 'Fixe, dans l’axe (±8°)' };
const W_NAMES = ['Légère', 'Moyenne', 'Lourde'];
const GUNS = {
  mg:      { name: 'Mitrailleuse',   desc: 'Polyvalente, tourelle rapide.',                         w: 0, mount: 'turret', rate: 13,  dmg: 2.0,  heat: 0.02,  pellets: 1, spread: 0.025, speed: 165, life: 0.45, turn: 3.2 },
  shotgun: { name: 'Fusil à pompe',  desc: 'Dévastateur de près, inutile de loin.',                 w: 1, mount: 'turret', rate: 1.6, dmg: 2.7,  heat: 0.3,   pellets: 7, spread: 0.09,  speed: 150, life: 0.2,  turn: 3.6 },
  laser:   { name: 'Laser',          desc: 'Rayon instantané sur un dôme 360° : il touche dès qu’il vise, mais chauffe vite.', w: 1, mount: 'dome', kind: 'beam', rate: 20, dmg: 1.1, heat: 0.017, pellets: 1, spread: 0, speed: 0, life: 0, range: 85, turn: 2.4 },
  flamer:  { name: 'Lance-flammes',  desc: 'Napalm à courte portée : la cible continue de brûler 3 s après.', w: 1, mount: 'turret', kind: 'flame', rate: 15, dmg: 0.9, heat: 0.022, pellets: 1, spread: 0.12, speed: 38, life: 0.55, turn: 3.2, burn: 7, burnT: 3 },
  grenade: { name: 'Lance-grenades', desc: 'Tir en cloche qui explose à l’impact, de 7 à 68 m : vise le sol où tu veux la faire éclater, elle passe par-dessus les obstacles et ricoche sur les murs.', w: 1, mount: 'turret', kind: 'grenade', rate: 1.3, dmg: 29, radius: 6, heat: 0.2, pellets: 1, spread: 0.01, speed: 40, life: 2.6, turn: 2.6 },
  cannon:  { name: 'Canon',          desc: 'Précis et longue portée, tourelle lente.',              w: 2, mount: 'turret', rate: 2.2, dmg: 12,   heat: 0.17,  pellets: 1, spread: 0.006, speed: 200, life: 0.5,  turn: 2.0 },
  gatling: { name: 'Gatling',        desc: 'Fixée dans l’axe de la voiture comme dans les vraies courses à mort : énorme cadence, mais on vise en braquant.', w: 2, mount: 'fixed', rate: 24, dmg: 1.8, heat: 0.012, pellets: 1, spread: 0.03, speed: 170, life: 0.45, turn: 6 }
};
// SECONDARY (right click, ammo). start/max: ammo at the start (and the race cap) / arena cap · pad: refill per pad
const ROCKETS = {
  std:     { name: 'Roquette',        desc: 'Tir droit devant, gros dégâts de zone.', w: 1, dmg: 36, radius: 7, speed: 92 },
  homing:  { name: 'Roquette guidée', desc: 'Maintiens le clic droit pour verrouiller une cible, relâche pour tirer. Plus lente, moins forte, on peut l’esquiver.', w: 1, dmg: 26, radius: 5, speed: 70, turn: 1.5, lock: 0.6, range: 100 },
  salvo:   { name: 'Salve',           desc: 'Quatre mini-roquettes en éventail pour couvrir une zone.', w: 1, dmg: 13, radius: 3.5, speed: 88, count: 4, spread: 0.15 },
  sticky:  { name: 'Bombe collante',  desc: 'Se colle à la voiture touchée (ou au sol) et explose 2 s plus tard.', w: 0, kind: 'sticky', dmg: 34, radius: 5, speed: 75, fuse: 2.2, start: 3, max: 6, pad: 2 },
  harpoon: { name: 'Harpon',          desc: 'Accroche une voiture par un câble pendant 2,5 s : la plus lourde tire l’autre. Pour ramener un fuyard ou l’envoyer dans un mur.', w: 0, kind: 'harpoon', dmg: 15, speed: 130, range: 70, tether: 2.5, start: 4, max: 6, pad: 3 },
  emp:     { name: 'Impulsion EMP',   desc: 'Coupe le moteur et les armes des voitures prises dans l’éclair (1,8 s) et grille les boucliers.', w: 1, kind: 'emp', dmg: 6, radius: 10, speed: 85, stun: 1.8, start: 2, max: 4, pad: 2 },
  wave:    { name: 'Onde de choc',    desc: 'Repousse tout autour de toi : voitures, grenades, et renvoie les roquettes à leur tireur.', w: 1, kind: 'wave', dmg: 6, radius: 16, push: 20, start: 3, max: 5, pad: 2, cd: 2.5 },
  vortex:  { name: 'Mini trou noir',  desc: 'S’ouvre au bout de 1 s et aspire les voitures proches pendant 3,5 s, puis implose.', w: 2, kind: 'vortex', dmg: 30, radius: 24, speed: 50, pull: 34, start: 2, max: 3, pad: 1 }
};
// E key: the item chosen in the garage (pads refill it)
const ITEMS = {
  mines: { name: 'Mines',  desc: 'Trois mines larguées derrière toi.', n: 3 },
  oil:   { name: 'Huile',  desc: 'Deux flaques qui font partir en tête-à-queue.', n: 2 },
  smoke: { name: 'Fumée',  desc: 'Un écran de fumée de 5 s qui aveugle les poursuivants.', n: 1 },
  flash: { name: 'Flash',  desc: 'Deux grenades éblouissantes larguées derrière : ceux qui arrivent face à elles sont aveuglés 2,5 s.', n: 2 }
};
const PROJ_CODE = { gren: 1, sticky: 2, harpoon: 3, emp: 4, vortex: 5, flash: 6 }, FIXED_ARC = 0.14;
const gunArc = g => g.mount === 'dome' ? PI : g.mount === 'fixed' ? FIXED_ARC : C.TURRET_ARC;
// the gun as this car fires it
function carGun(L) {
  const g = GUNS[L.gun] || GUNS.mg, m = (CARS[L.car] || CARS.prowler).wmod || {};
  return Object.assign({}, g, { base: g, dmg: g.dmg * (m.dmg || 1), rate: g.rate * (m.rate || 1), heat: g.heat * (m.heat || 1), turn: g.turn * (m.turn || 1),
    speed: g.kind === 'grenade' ? g.speed : g.speed * (m.range || 1), range: g.range ? g.range * (m.range || 1) : undefined, burn: g.burn ? g.burn * (m.dmg || 1) : undefined });
}
// grenade launcher: the turret's pitch range (−10° to +10°) maps onto launch angles of 3° to 34°,
// so it lobs from about 7 m to 68 m (gravity 22 m/s²)
const GREN_G = 22, grenTheta = p => 0.05 + (clamp(p, C.PITCH_MIN, C.PITCH_MAX) - C.PITCH_MIN) / (C.PITCH_MAX - C.PITCH_MIN) * 0.55;
const grenPitch = (g, d) => C.PITCH_MIN + (0.5 * Math.asin(clamp(d * GREN_G / (g.speed * g.speed), 0, 1)) - 0.05) / 0.55 * (C.PITCH_MAX - C.PITCH_MIN);
const gunReach = g => g.kind === 'beam' ? g.range : g.kind === 'grenade' ? 58 : g.speed * g.life;
const ammoStart = k => k.start || C.ROCKETS_START, ammoMax = k => k.max || C.ROCKETS_MAX, ammoPad = k => k.pad || C.ROCKETS_PAD;
// what the weapons weigh: a heavy load costs top speed, acceleration and a little steering,
// much more on a light car than on a heavy one (pen grows with 1/mass²)
// mech: the mechanical race's workshop counts too (armour plates, the car's part, the extra bay weigh)
function carStats(L, mech) {
  const cd = CARS[L.car] || CARS.prowler, M = mech ? cleanMech(L.car, L.mech) : null, part = M && M.part ? MECH_PARTS[L.car] : null;
  const wW = ((GUNS[L.gun] || GUNS.mg).w || 0) + ((ROCKETS[L.rocket] || ROCKETS.std).w || 0), mW = M ? mechWeight(L.car, M) : 0, W = wW + mW;
  const pen = W * 0.0045 / (cd.mass * cd.mass);
  return { W: Math.round(W * 10) / 10, wW, mW: Math.round(mW * 10) / 10, pen, spd: cd.spd * (1 - pen), acc: cd.acc * (1 - 4 * pen), steer: cd.steer * (1 - 1.5 * pen),
    grip: cd.grip * (part && part.grip || 1), mass: cd.mass, armor: cd.armor + (part && part.armor || 0), turbo: part && part.turbo || 1 };
}
/* ---- mechanical race workshop ----
   Each car has a budget of points: armour on each zone (front, rear, left, right; 0 to 3 plates, 1 point
   each), its own special part (3 points) and one extra bay (2 points). The total is fixed per car, so a
   choice is a style, not more power; and everything weighs, with the same penalty as the weapons. */
const MECH_BUDGET = { hornet: 6, scout: 6, interceptor: 7, drifter: 7, comet: 7, prowler: 8, ram: 9, howitzer: 9, heavy: 10 };
const ARM_K = 0.15, ARM_W = 0.35, ARM_MAX = 3, PART_COST = 3, BAY_COST = 2;
const MECH_PARTS = {
  scout:       { name: 'Aileron',          desc: 'Adhérence +12 %.', w: 0.3, grip: 1.12 },
  interceptor: { name: 'Déflecteur',       desc: 'Avant : 25 % de dégâts en moins, en plus des plaques.', w: 0.4, prot: [0.25, 0, 0, 0] },
  hornet:      { name: 'Cage légère',      desc: 'Blindage +15.', w: 0.3, armor: 15 },
  comet:       { name: 'Becquet',          desc: 'Adhérence +8 %.', w: 0.3, grip: 1.08 },
  howitzer:    { name: 'Tablier arrière',  desc: 'Arrière : 30 % de dégâts en moins, en plus des plaques.', w: 0.7, prot: [0, 0.3, 0, 0] },
  drifter:     { name: 'Jupes latérales',  desc: 'Flancs : 25 % de dégâts en moins, en plus des plaques.', w: 0.5, prot: [0, 0, 0.25, 0.25] },
  prowler:     { name: 'Arceau',           desc: 'Blindage +25.', w: 0.5, armor: 25 },
  ram:         { name: 'Pare-buffle',      desc: 'Avant : 30 % de dégâts en moins, et ses chocs font 20 % de dégâts en plus.', w: 0.8, prot: [0.3, 0, 0, 0], hit: 1.2 },
  heavy:       { name: 'Plaques lourdes',  desc: 'Toutes les zones : 10 % de dégâts en moins, en plus des plaques.', w: 1.2, prot: [0.1, 0.1, 0.1, 0.1] }
};
const MECH_BAYS = {
  none: { name: 'Aucun', desc: 'Pas d’emplacement en plus.', w: 0 },
  ammo: { name: 'Soute', desc: 'Trois munitions secondaires de plus, au départ et au maximum.', w: 0.6, ammo: 3 },
  item: { name: 'Coffre', desc: 'Une charge d’objet E de plus à chaque recharge.', w: 0.4, item: 1 }
};
const ZONE_SHORT = ['Avant', 'Arrière', 'Gauche', 'Droite'];
const mechCost = M => M.arm.reduce((a, b) => a + b, 0) + (M.part ? PART_COST : 0) + (M.bay !== 'none' ? BAY_COST : 0);
const mechWeight = (car, M) => M.arm.reduce((a, b) => a + b, 0) * ARM_W + (M.part ? MECH_PARTS[car].w : 0) + MECH_BAYS[M.bay].w;
// ready-made set-ups, fitted to the car's budget
const MECH_PRESETS = {
  bal:    { name: 'Équilibré',    arm: [1, 1, 1, 1], part: 1, bay: 'none', fill: [0, 2, 3, 1] },
  front:  { name: 'Blindé avant', arm: [3, 1, 1, 1], part: 0, bay: 'none', fill: [2, 3, 1] },
  light:  { name: 'Léger',        arm: [0, 0, 0, 0], part: 1, bay: 'none', fill: [] },
  gunner: { name: 'Artilleur',    arm: [1, 0, 1, 1], part: 0, bay: 'ammo', fill: [0, 2, 3, 1] }
};
function mechPreset(car, key) {
  const P = MECH_PRESETS[key] || MECH_PRESETS.bal, B = MECH_BUDGET[car] || 8;
  const M = cleanMech(car, { arm: P.arm.slice(), part: P.part, bay: P.bay });
  for (let k = 0, guard = 0; guard < 12 && P.fill.length; guard++, k++) { const z = P.fill[k % P.fill.length]; if (mechCost(M) < B && M.arm[z] < ARM_MAX) M.arm[z]++; }
  return M;
}
// any set-up the network sends is brought back within the rules and the budget
function cleanMech(car, m) {
  if (!CARS[car]) car = 'prowler';
  m = m || {};
  const M = { arm: [0, 1, 2, 3].map(i => clamp(Math.round(+(m.arm || [])[i]) || 0, 0, ARM_MAX)), part: m.part ? 1 : 0, bay: MECH_BAYS[m.bay] ? m.bay : 'none' };
  if (!m.arm) return mechPreset(car, 'bal');
  const B = MECH_BUDGET[car] || 8;
  if (mechCost(M) > B) M.bay = 'none';
  if (mechCost(M) > B) M.part = 0;
  while (mechCost(M) > B) { let z = 0; for (let i = 1; i < 4; i++) if (M.arm[i] > M.arm[z]) z = i; M.arm[z]--; }
  return M;
}
// how much of a hit each zone keeps out (0..0.7)
function mechProt(car, M) { const P = M.part ? MECH_PARTS[car].prot : null; return M.arm.map((a, i) => Math.min(0.7, a * ARM_K + (P ? P[i] : 0))); }
function cleanLoadout(l) {
  l = l || {};
  return { car: CARS[l.car] ? l.car : 'prowler', gun: GUNS[l.gun] ? l.gun : 'mg', rocket: ROCKETS[l.rocket] ? l.rocket : 'std', item: ITEMS[l.item] ? l.item : 'mines', color: okColor(+l.color) ? +l.color : PALETTE[0], mech: cleanMech(CARS[l.car] ? l.car : 'prowler', l.mech) };
}
const TEAM_COLORS = [0xff6a1a, 0x2f6fd6];
const BALL_GUN = 'mg';
const MODES = ['race', 'mech', 'arena', 'ball', 'hill', 'surv', 'train'];   // (the round arena, once a mode, is now an arena map)
const TIMES = [120, 180, 300, 600];
const AI_NAMES = ['RASOIR', 'BULLDOZER', 'VEUVE NOIRE', 'LE BOUCHER', 'KRYPTE', 'FERRAILLE'];
// Ball teams (0 orange, 1 blue). prefs: one entry per human, 0, 1 or -1 (no preference).
// Humans who chose keep their team; the others, then the AI cars, each go to the smaller team
// (orange on a tie). The lobby, the server and the race all use this, so the screen shows the real teams.
function ballTeams(prefs, nAI) {
  const n = [0, 0], hum = prefs.map(p => (p === 0 || p === 1) ? p : -1);
  for (const t of hum) if (t >= 0) n[t]++;
  for (let i = 0; i < hum.length; i++) if (hum[i] < 0) { hum[i] = n[1] < n[0] ? 1 : 0; n[hum[i]]++; }
  const ai = [];
  for (let i = 0; i < nAI; i++) { const t = n[1] < n[0] ? 1 : 0; ai.push(t); n[t]++; }
  return { humans: hum, ai };
}
const PAD_GROUPS = [160, 340, 520, 700, 880, 1060], PAD_LAT = [-6, 0, 6];
const PAD_ORDER = [['rocket', 'item', 'repair'], ['item', 'repair', 'rocket'], ['repair', 'rocket', 'item']];
const REAR_KEYS = ['oil', 'mines', 'smoke', 'flash'], REAR_N = { oil: 2, mines: 3, smoke: 1, flash: 2 }, REAR_CODE = { oil: 1, mines: 2, smoke: 3, flash: 4 };
// snapshot layout of one car
const F = { x: 0, z: 1, h: 2, vF: 3, vL: 4, tur: 5, armor: 6, flags: 7, steer: 8, nitro: 9, rockets: 10, rear: 11, rearN: 12, heat: 13, overheat: 14, progress: 15, finishTime: 16, kills: 17, deaths: 18, respawnT: 19, smokeT: 20, invuln: 21, tp: 22, oil: 23, oilSpin: 24, y: 25, vy: 26, shield: 27, shieldT: 28, sui: 29, stun: 30, burn: 31, blind: 32, teth: 33, beam: 34, assists: 35, dmgOut: 36, score: 37, st2: 38 };
const FL = { alive: 1, finished: 2, turbo: 4, drifting: 8, oil: 16, air: 32 };

TRACKS.ardoise.ctrl = CTRL;
// shortcuts: [entry sample, exit sample, tangent scale]. A narrow paved lane that leaves the track
// where it bends away and joins it further on: shorter and just as fast, but tight, with concrete
// pillars to slalom between (a clean line pays, a sloppy one costs more than it saves) and no pads.
TRACKS.ardoise.cuts = [[320, 490, 1.2], [820, 990, 1.2]];
TRACKS.docks.cuts = [[190, 350, 1.2], [915, 1060, 0.8]];
TRACKS.canyon.cuts = [[196, 365, 1], [811, 981, 1]];   // straight on past a hairpin, to the one two legs on
// over the hill: a steel ramp up, a crest you fly off, and a ramp down (prof: [lane fraction, height, 's' eased | 'l' straight])
TRACKS.raffinerie.cuts = [[810, 1010, 1]];
TRACKS.aerodrome.cuts = [[800, 1124, 1, { wide: true, via: [[-230,85],[-300,80],[-310,45],[-240,25],[-205,0],[-220,-35],[-300,-50],[-320,-120]], prof: [[0.1,0],[0.5,6.5],[0.54,6.6,'l'],[0.553,8.8,'l'],[0.6,3.5,'l'],[0.88,0]] }]];
TRACKS.port.cuts = [[480,680,1]];
TRACKS.plateau.cuts = [[950, 1150, 1, { wide: true, via: [[-310,200],[-345,110],[-330,30]], prof: [[0.12,0],[0.4,5.5],[0.47,5.6,'l'],[0.492,7.8,'l'],[0.57,2.5,'l'],[0.85,0]] }]];
TRACKS.karting.cuts = [[460, 860, 1, { wide: true, via: [[-205,-125],[-235,-105],[-225,-75],[-140,-55],[-110,0],[-190,45],[-160,115]] }]];
// a service gate (see makeStrips' neighbour in buildTrack) instead of a barricade on one shortcut
// circuits for the fights: more flame traps (the Mastodonte shrugs off what they bring), more plates (the Rôdeur takes more from them)
TRACKS.docks.trapsAt = TRACKS.raffinerie.trapsAt = [[0.2, 1], [0.4, -1], [0.62, 1], [0.84, -1]];
TRACKS.aerodrome.pads = [110, 260, 400, 540, 680, 820, 960, 1100];
TRACKS.ardoise.svc = [1]; TRACKS.docks.svc = [0]; TRACKS.canyon.svc = [1];
TRACKS.fourneaux.cuts = [[640, 790, 0.8, { prof: [[0.18, 0], [0.3, 1, 's'], [0.44, 4.3, 'l'], [0.48, 6, 'l'], [0.66, 1.2, 'l'], [0.8, 0, 's']], posts: [0.24, 0.76] }]];
const TUNNEL_H = 8, DRUM_R = 1.7, SLOPE_G = 11, GRAV_T = 25;
// eased profile through keys [x, h(, 'l' straight)]
function profile(keys, x, wrap) {
  if (x <= keys[0][0]) return keys[0][1];
  for (let k = 1; k < keys.length; k++) {
    const a = keys[k - 1], b = keys[k];
    if (x <= b[0]) { const t = (x - a[0]) / (b[0] - a[0] || 1); return a[1] + (b[1] - a[1]) * (b[2] === 'l' ? t : 0.5 - 0.5 * Math.cos(Math.PI * t)); }
  }
  const l = keys[keys.length - 1];
  if (!wrap) return l[1];
  const t = (x - l[0]) / (wrap - l[0] || 1); return l[1] + (keys[0][1] - l[1]) * (0.5 - 0.5 * Math.cos(Math.PI * t));
}
// a route (spec.wide): a second way round, as wide as a real road (16 m), no pillars; it counts as track like a shortcut
// barricades across the mouth of each narrow shortcut: shoot them down or ram them at speed;
// they are rebuilt GATE_BACK s later (walled circuits only: on an open one you would just drive round)
const GATE_HP = 60, GATE_BACK = 25, GATE_RAM = 22, GATE_RISE = 2.5;
function makeGate(T, sc) {
  // clear of the road everywhere, not only near the fork: a lane can run beside a later part of the
  // circuit (on Fort-Ardoise the track comes back past the service lane), and a gate there blocked the road
  const H = sc.H, roadY = T.H;
  const clear = j => {
    let m = Infinity;
    for (const s of [-1, 0, 1]) {
      const x = sc.PX[j] + sc.NX[j] * (sc.half + 0.6) * s, z = sc.PZ[j] + sc.NZ[j] * (sc.half + 0.6) * s;
      for (let i = 0; i < T.N; i++) {
        if (H && roadY && Math.abs(roadY[i] - H[j]) > 4) continue;   // a road far above or below does not touch it
        const d = Math.hypot(T.PX[i] - x, T.PZ[i] - z); if (d < m) m = d;
      }
    }
    return m - C.HALF_W;
  };
  const lim = Math.floor(sc.M * 0.6);
  let j = 0, best = 0, bestC = -Infinity;
  for (; j < lim; j++) { const cl = clear(j); if (cl > bestC) { bestC = cl; best = j; } if (cl > 2.5) break; }
  if (j < lim) { const j2 = Math.min(lim, j + 2); if (clear(j2) >= clear(j)) j = j2; } else j = best;   // (a little way in, if that stays clear)
  return { j, x: sc.PX[j], z: sc.PZ[j], tx: sc.TX[j], tz: sc.TZ[j], nx: sc.NX[j], nz: sc.NZ[j], half: sc.half + 0.6, y: sc.H ? sc.H[j] : 0, alive: true, rise: 1, hp: GATE_HP, t: 0, by: -1 };
}
// a point against a standing barricade (r: how thick it counts, for a shot or a car)
function gateAt(T, x, z, y, r) {
  for (let i = 0; i < T.gates.length; i++) {
    const g = T.gates[i], ri = g.rise == null ? 1 : g.rise; if (!g.alive || ri < 0.45 || y < g.y - 0.5 || y > g.y + 2.6 * ri) continue;
    const dx = x - g.x, dz = z - g.z, al = dx * g.tx + dz * g.tz, la = dx * g.nx + dz * g.nz;
    if (Math.abs(al) < r && Math.abs(la) < g.half) return g;
  }
  return null;
}
function collideGates(T, c, onWall) {
  if (!T.gates || !T.gates.length) return;
  const g = gateAt(T, c.x, c.z, (c.y || 0) + 0.5, WALL_REACH); if (!g) return;
  const al = (c.x - g.x) * g.tx + (c.z - g.z) * g.tz, s = al >= 0 ? 1 : -1, vn = -(c.vx * g.tx + c.vz * g.tz) * s;
  if (vn > GATE_RAM && !g.svc) { g.alive = false; g.by = c.id; c.vx *= 0.7; c.vz *= 0.7; return; }   // rammed through
  const pen = WALL_REACH - Math.abs(al); c.x += g.tx * s * pen; c.z += g.tz * s * pen;
  if (vn > 0) { c.vx += g.tx * s * vn * 1.4; c.vz += g.tz * s * vn * 1.4; c.vx *= 0.985; c.vz *= 0.985; if (onWall) onWall(c, vn, c.x - g.tx * s * WALL_REACH, c.z - g.tz * s * WALL_REACH); }
}
const CUT_HALF = 4.5, ROUTE_HALF = 8, CUT_STEP = 1.5, POST_R = 0.9, POST_LAT = 2.4;   // a pillar leaves a clear 3 m corridor on its other side
function buildCut(T, a, b, k, spec) {
  const ax = T.PX[a], az = T.PZ[a], bx = T.PX[b], bz = T.PZ[b];
  const dense = [];
  if (spec && spec.via && spec.via.length) {
    // through way points: they are the corners of a polygon from a to b, rounded (Chaikin, a quadratic
    // B-spline) so each bend's radius follows its legs. The lane starts and ends KV samples outside a and b,
    // on the track and along it.
    const KV = 24, N = T.N, a0 = (a - KV + N) % N, b0 = (b + KV) % N;
    let Q = [[T.PX[a0], T.PZ[a0]], [ax, az]].concat(spec.via, [[bx, bz], [T.PX[b0], T.PZ[b0]]]);
    for (let it = 0; it < 6; it++) {
      const R = [Q[0]];
      for (let q = 0; q < Q.length - 1; q++) { const P = Q[q], P1 = Q[q + 1]; if (q > 0) R.push([P[0] * 0.75 + P1[0] * 0.25, P[1] * 0.75 + P1[1] * 0.25]); if (q < Q.length - 2) R.push([P[0] * 0.25 + P1[0] * 0.75, P[1] * 0.25 + P1[1] * 0.75]); }
      R.push(Q[Q.length - 1]); Q = R;
    }
    for (const q of Q) dense.push(q);
    a = a0; b = b0;
  } else {
    const m = Math.hypot(bx - ax, bz - az) * k;
    for (let i = 0; i <= 600; i++) {
      const t = i / 600, t2 = t * t, t3 = t2 * t, h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
      dense.push([h00 * ax + h10 * m * T.TX[a] + h01 * bx + h11 * m * T.TX[b], h00 * az + h10 * m * T.TZ[a] + h01 * bz + h11 * m * T.TZ[b]]);
    }
  }
  // even spacing along the curve
  const pts = [dense[0]]; let acc = 0;
  for (let i = 1; i < dense.length; i++) {
    let [x0, z0] = dense[i - 1]; const [x1, z1] = dense[i]; let seg = Math.hypot(x1 - x0, z1 - z0);
    while (acc + seg >= CUT_STEP) { const f = (CUT_STEP - acc) / seg; x0 += (x1 - x0) * f; z0 += (z1 - z0) * f; pts.push([x0, z0]); seg = Math.hypot(x1 - x0, z1 - z0); acc = 0; }
    acc += seg;
  }
  const dl = dense[dense.length - 1]; if (Math.hypot(dl[0] - pts[pts.length - 1][0], dl[1] - pts[pts.length - 1][1]) > 0.3) pts.push(dl);
  const wide = !!(spec && spec.wide), M = pts.length, sc = { a, b, M, wide, half: wide ? ROUTE_HALF : CUT_HALF, PX: new Float32Array(M), PZ: new Float32Array(M), TX: new Float32Array(M), TZ: new Float32Array(M), NX: new Float32Array(M), NZ: new Float32Array(M) };
  for (let j = 0; j < M; j++) {
    sc.PX[j] = pts[j][0]; sc.PZ[j] = pts[j][1];
    const p0 = pts[Math.max(0, j - 1)], p1 = pts[Math.min(M - 1, j + 1)], l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
    sc.TX[j] = (p1[0] - p0[0]) / l; sc.TZ[j] = (p1[1] - p0[1]) / l; sc.NX[j] = -sc.TZ[j]; sc.NZ[j] = sc.TX[j];
  }
  sc.x0 = Math.min(...sc.PX) - 20; sc.x1 = Math.max(...sc.PX) + 20; sc.z0 = Math.min(...sc.PZ) - 20; sc.z1 = Math.max(...sc.PZ) + 20;
  sc.len = (M - 1) * CUT_STEP;
  sc.nearest = (x, z) => {
    if (x < sc.x0 || x > sc.x1 || z < sc.z0 || z > sc.z1) return -1;
    let best = -1, bd = Infinity;
    for (let j = 0; j < M; j++) { const dx = x - sc.PX[j], dz = z - sc.PZ[j], d = dx * dx + dz * dz; if (d < bd) { bd = d; best = j; } }
    // the lane stops at its two ends (beyond them is the main road, or nothing): no phantom extension
    if (best === 0 && (x - sc.PX[0]) * sc.TX[0] + (z - sc.PZ[0]) * sc.TZ[0] < -0.5) return -1;
    if (best === M - 1 && (x - sc.PX[M - 1]) * sc.TX[M - 1] + (z - sc.PZ[M - 1]) * sc.TZ[M - 1] > 0.5) return -1;
    return best;
  };
  sc.lateral = (x, z, j) => (x - sc.PX[j]) * sc.NX[j] + (z - sc.PZ[j]) * sc.NZ[j];
  // main-track sample that stands for a point of the shortcut (keeps lap progress counting)
  sc.mapIdx = j => (a + Math.round(((b - a + T.N) % T.N) * j / (M - 1))) % T.N;
  // pillars, alternating sides, spread over the middle of the lane; aiLat: the line that misses them
  const nP = wide && !(spec && spec.posts) ? 0 : spec && spec.posts ? spec.posts.length : Math.max(2, Math.round(sc.len / 55));
  sc.posts = [];
  for (let p = 0; p < nP; p++) {
    const j = Math.round(M * (spec && spec.posts ? spec.posts[p] : 0.25 + 0.5 * (nP === 1 ? 0.5 : p / (nP - 1)))), side = p % 2 ? -1 : 1;
    sc.posts.push({ j, x: sc.PX[j] + sc.NX[j] * side * POST_LAT, z: sc.PZ[j] + sc.NZ[j] * side * POST_LAT, side, r: POST_R });
  }
  // the line: the far side of the next pillar, smoothed so the car weaves rather than jerks
  const raw = new Float32Array(M), aiLat = sc.aiLat = new Float32Array(M);
  for (let j = 0; j < M; j++) { const p = sc.posts.find(p => p.j + 3 >= j); raw[j] = p ? -p.side * 1.5 : 0; }
  for (let j = 0; j < M; j++) { let v = 0, n = 0; for (let q = Math.max(0, j - 8); q <= Math.min(M - 1, j + 8); q++) { v += raw[q]; n++; } aiLat[j] = v / n; }
  // height: from one end's to the other's, plus the lane's own hill
  if (T.H) {
    sc.H = new Float32Array(M);
    for (let j = 0; j < M; j++) { const f = j / (M - 1); sc.H[j] = T.H[a] + (T.H[b] - T.H[a]) * f + (spec && spec.prof ? profile(spec.prof, f) : 0); }
    // where the lane still overlaps the road at a fork it must lie exactly on that road (a step there throws the
    // car into the air), then ease into its own line over the next 30 m
    const N = T.N, Hm = new Float32Array(M), ov = new Uint8Array(M);
    for (let j = 0; j < M; j++) {
      const x = sc.PX[j], z = sc.PZ[j], i = T.nearest(x, z, sc.mapIdx(j)), f = clamp(((x - T.PX[i]) * T.TX[i] + (z - T.PZ[i]) * T.TZ[i]) / T.SEG, -1, 1), k = (i + (f < 0 ? -1 : 1) + N) % N;
      Hm[j] = T.H[i] + (T.H[k] - T.H[i]) * Math.abs(f);
      ov[j] = Math.abs(T.lateral(x, z, i)) < C.HALF_W + sc.half + 1.5 ? 1 : 0;
    }
    let j0 = 0; while (j0 < M - 1 && ov[j0 + 1]) j0++;
    let j1 = M - 1; while (j1 > 0 && ov[j1 - 1]) j1--;
    const BL = 20, ease = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
    for (let j = 0; j < M; j++) {
      const w = Math.min(ease((j - j0) / BL), ease((j1 - j) / BL));
      sc.H[j] = Hm[j] + (sc.H[j] - Hm[j]) * w;
    }
    for (const p of sc.posts) p.y = sc.H[p.j];
  }
  return sc;
}
/* Boost strips: chevrons painted across part of the road. They all look alike; each one only fires
   under its own condition, written nowhere on screen:
   wake: another car crossed it less than 2 s before (never for the leader with nobody ahead)
   clean: taken near top speed, square in its middle, without having touched a wall for 2.5 s
   chain: right after the strip before it fired for this car (a pair on two bends)
   slide: taken in a real drift
   Placed from the road's curvature, the same each time; a twisty circuit gets more wake strips (there,
   the rear weapons protect whoever leads). */
const STRIP_LEN = 6, STRIP_HALF = 3.2, STRIP_T = 1.1, STRIP_PUSH = 10;
function makeStrips(T, def) {
  const N = T.N, K = trackCurvature(T), out = [];
  const far = (i, q) => { const d = Math.abs(i - q); return Math.min(d, N - d); };
  const free = i => far(i, 0) > 60 && (def.pads || PAD_GROUPS).every(g => far(i, g) > 18) && T.cuts.every(sc => far(i, sc.a) > 35 && far(i, sc.b) > 25)
    && (T.traps || []).every(t => far(i, t.i) > 25) && out.every(o => far(i, o.i) > 40) && (def.drums || []).every(d => far(i, d[0]) > 20);
  const add = (i, lat, kind, prev) => {
    i = (i + N) % N; if (out.length >= 6 || !free(i)) return -1;
    lat = clamp(lat, -C.HALF_W + STRIP_HALF + 0.5, C.HALF_W - STRIP_HALF - 0.5);
    out.push({ i, lat, kind, prev: prev == null ? -1 : prev, x: T.PX[i] + T.NX[i] * lat, z: T.PZ[i] + T.NZ[i] * lat, y: T.H ? T.H[i] : 0, tx: T.TX[i], tz: T.TZ[i], nx: T.NX[i], nz: T.NZ[i] });
    return out.length - 1;
  };
  // bends: runs of samples tighter than 70 m
  const bends = []; let st = -1;
  for (let i = 0; i < N + 1; i++) { const on = K[i % N] > 1 / 70; if (on && st < 0) st = i; if (!on && st >= 0) { if (i - st > 8) bends.push([st, i]); st = -1; } }
  const inside = j => { const ta = T.tangAng(j), turn = wrapA(T.tangAng((j + 6) % N) - T.tangAng((j - 6 + N) % N)); return Math.sign(turn) * Math.sign(T.NX[j] * Math.cos(ta) - T.NZ[j] * Math.sin(ta)) || 1; };
  const apex = ([a, b]) => { let m = a; for (let i = a; i < b; i++) if (K[i % N] > K[m % N]) m = i; return m % N; };
  // the tightest bends: a slide strip at the apex, on the inside
  const tight = bends.slice().sort((p, q) => K[apex(q)] - K[apex(p)]);
  for (const bd of tight.slice(0, 2)) { const m = apex(bd); add(m, inside(m) * C.HALF_W, 'slide'); }   // (against the inside kerb: on the racing line)
  // a clean strip out of a bend onto a straight, mid-road
  for (const bd of bends) { if (out.filter(o => o.kind === 'clean').length >= 2) break; const e = bd[1] + 18; if (K[e % N] < 1 / 200) add(e, 0, 'clean'); }
  // a chain: out of one bend, then out of the next one
  for (let k = 0; k + 1 < bends.length; k++) {
    const e1 = bends[k][1] + 10, e2 = bends[k + 1][1] + 10; if (e2 - e1 > 220 || e2 - e1 < 60) continue;
    const a = add(e1, inside(bends[k][1] % N) * 3, 'clean'); if (a < 0) continue;
    if (add(e2, inside(bends[k + 1][1] % N) * 3, 'chain', a) < 0) out.pop();
    else break;
  }
  // wake strips on the straights (more on a twisty circuit)
  const twisty = bends.length >= 9;
  const runs = []; st = -1;
  for (let i = 0; i < N + 1; i++) { const on = K[i % N] < 1 / 150; if (on && st < 0) st = i; if (!on && st >= 0) { runs.push([st, i]); st = -1; } }
  runs.sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]));
  let nw = 0;
  for (const [a, b] of runs) { if (nw >= (twisty ? 3 : 2) || b - a < 50) break; const lat = ((a * 7) % 3 - 1) * 4; if (add(Math.floor((a + b) / 2), lat, 'wake') >= 0) nw++; }
  // at least four on every circuit: wake strips where the road is calm enough, spread round the lap
  for (let k = 0; k < 16 && out.length < 4; k++) { const i = Math.floor(N * ((k * 5) % 16 + 0.5) / 16); if (K[i] < 1 / 90) add(i, ((k % 3) - 1) * 4, 'wake'); }
  return out;
}
function buildTrack(THREE, id) {
  const N = C.N, tid = TRACKS[id] ? id : 'ardoise';
  const curve = new THREE.CatmullRomCurve3(TRACKS[tid].ctrl.map(p => new THREE.Vector3(p[0], 0, p[1])), true, 'centripetal');
  const PX = new Float32Array(N), PZ = new Float32Array(N), TX = new Float32Array(N), TZ = new Float32Array(N), NX = new Float32Array(N), NZ = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const p = curve.getPointAt(i / N), t = curve.getTangentAt(i / N);
    PX[i] = p.x; PZ[i] = p.z;
    const l = Math.hypot(t.x, t.z); TX[i] = t.x / l; TZ[i] = t.z / l;
    NX[i] = -TZ[i]; NZ[i] = TX[i];
  }
  const T = { N, PX, PZ, TX, TZ, NX, NZ, SEG: curve.getLength() / N };
  const def = TRACKS[tid];
  // relief (only some tracks): road height per sample, its slope, tunnel roof
  const H = T.H = def.hills ? new Float32Array(N) : null;
  if (H) {
    for (let i = 0; i < N; i++) H[i] = profile(def.hills, i, N);
    T.roof = new Uint8Array(N);
    if (def.tunnel) for (let i = def.tunnel[0]; i <= def.tunnel[1]; i++) T.roof[i % N] = 1;
    // bridge: the raised road where its embankment would bury a road below (a deck on piers there instead)
    T.deck = new Uint8Array(N);
    for (let i = 0; i < N; i++) {
      if (H[i] < 3) continue;
      const w = C.HALF_W + 1.1 + 2 * H[i];
      for (let j = 0; j < N && !T.deck[i]; j++) {
        const k = Math.abs(i - j); if (Math.min(k, N - k) < 60 || H[i] - H[j] < 3) continue;
        const t = clamp((PX[j] - PX[i]) * NX[i] + (PZ[j] - PZ[i]) * NZ[i], -w, w);
        if (Math.hypot(PX[j] - PX[i] - NX[i] * t, PZ[j] - PZ[i] - NZ[i] * t) < C.HALF_W + 3) T.deck[i] = 1;
      }
    }
    T.deckList = []; for (let i = 0; i < N; i++) if (T.deck[i]) T.deckList.push(i);
  }
  T.tangAng = i => Math.atan2(TX[i], TZ[i]);
  T.nearest = (x, z, hint, y) => {
    let best = hint, bd = Infinity;
    for (let k = -26; k <= 26; k++) {
      const i = (hint + k + N) % N, dx = x - PX[i], dz = z - PZ[i], d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = i; }
    }
    // the hint was stale (a respawn, a shortcut, reversing out of one): look along the whole track
    // (with relief, the level counts too: on the bridge or under it)
    if (bd > (C.HALF_W + 6) ** 2) {
      bd = Infinity;
      const wy = H && y !== undefined ? 4 : 0;
      for (let i = 0; i < N; i++) { const dx = x - PX[i], dz = z - PZ[i], d = dx * dx + dz * dz + (wy ? wy * (y - H[i]) ** 2 : 0); if (d < bd) { bd = d; best = i; } }
    }
    return best;
  };
  T.lateral = (x, z, i) => (x - PX[i]) * NX[i] + (z - PZ[i]) * NZ[i];
  // (raised road: its embankment widens the footprint, EMB metres out per metre of height)
  T.EMB = 2;
  T.isClear = (x, z, margin) => {
    for (let i = 0; i < N; i += 3) { const dx = x - PX[i], dz = z - PZ[i], m = margin + (H ? H[i] * T.EMB : 0); if (dx * dx + dz * dz < m * m) return false; }
    return true;
  };
  T.kind = 'track'; T.id = tid; T.name = TRACKS[tid].name;
  T.cuts = (TRACKS[tid].cuts || []).map(([a, b, k, spec]) => buildCut(T, a, b, k, spec));
  // which shortcut (if any) holds this point: the one it overflows least
  T.inCut = (x, z, slack) => {
    let best = null;
    for (const sc of T.cuts) {
      const j = sc.nearest(x, z); if (j < 0) continue;
      const l = sc.lateral(x, z, j), o = Math.abs(l) - (sc.half - slack);
      if (!best || o < best.o) best = { sc, j, l, o };
    }
    return best;
  };
  // Walls around shortcuts, shared by the physics and the drawing (one source of truth: no invisible walls).
  // Main walls open where a lane leaves or joins; a lane's walls are left out only where they would stand on
  // the main road itself. Near a shortcut the car collides with these very segments.
  const WALL_IN = 0.4, WALL_MID = 0.75;
  T.mainGap = [-1, 1].map(s => {
    const g = new Uint8Array(N);
    if (T.cuts.length) for (let i = 0; i < N; i++) { const o = s * (C.HALF_W + WALL_MID), h = T.inCut(PX[i] + NX[i] * o, PZ[i] + NZ[i] * o, -WALL_IN); g[i] = h && h.o < 0 ? 1 : 0; }
    return g;
  });
  for (const sc of T.cuts) {
    sc.wallHide = [-1, 1].map(s => {
      const g = new Uint8Array(sc.M);
      for (let j = 0; j < sc.M; j++) { const o = s * (sc.half + WALL_MID), x = sc.PX[j] + sc.NX[j] * o, z = sc.PZ[j] + sc.NZ[j] * o, i = T.nearest(x, z, sc.mapIdx(j)); g[j] = Math.abs(T.lateral(x, z, i)) < C.HALF_W + WALL_IN ? 1 : 0; }
      return g;
    });
    // inner wall faces inside this shortcut's box: [x0, z0, x1, z1]
    const segs = sc.segs = [], inBox = (x, z) => x > sc.x0 && x < sc.x1 && z > sc.z0 && z < sc.z1;
    [-1, 1].forEach((s, si) => {
      const o = s * (C.HALF_W + WALL_IN), g = T.mainGap[si];
      for (let i = 0; i < N; i++) {
        const k = (i + 1) % N; if (g[i] || g[k]) continue;
        const ax = PX[i] + NX[i] * o, az = PZ[i] + NZ[i] * o, bx = PX[k] + NX[k] * o, bz = PZ[k] + NZ[k] * o;
        if (inBox(ax, az) || inBox(bx, bz)) segs.push([ax, az, bx, bz]);
      }
      const oc = s * (sc.half + WALL_IN), hc = sc.wallHide[si];
      for (let j = 0; j < sc.M - 1; j++) { if (hc[j] || hc[j + 1]) continue; segs.push([sc.PX[j] + sc.NX[j] * oc, sc.PZ[j] + sc.NZ[j] * oc, sc.PX[j + 1] + sc.NX[j + 1] * oc, sc.PZ[j + 1] + sc.NZ[j + 1] * oc]); }
    });
  }
  T.cutBox = (x, z) => { for (const sc of T.cuts) if (x > sc.x0 + 12 && x < sc.x1 - 12 && z > sc.z0 + 12 && z < sc.z1 - 12) return sc; return null; };
  const isClear0 = T.isClear;
  T.isClear = (x, z, margin) => {
    if (!isClear0(x, z, margin)) return false;
    for (const sc of T.cuts) for (let j = 0, m = margin - C.HALF_W + sc.half, m2 = m * m; j < sc.M; j += 2) { const dx = x - sc.PX[j], dz = z - sc.PZ[j]; if (dx * dx + dz * dz < m2) return false; }
    return true;
  };
  // semi-open circuits: no walls; off the road the car slows down, water and ravines destroy it,
  // and far from any road the land rises into slopes nobody can climb (a hard limit)
  T.open = !!def.open; T.laps = def.laps || C.LAPS; T.bound = def.bound || 70;
  T.gates = T.open ? [] : T.cuts.filter(sc => !sc.wide).map(sc => { const g = makeGate(T, sc); Object.defineProperty(g, 'cut', { value: sc }); return (sc.gate = g); });
  T.gateAt = (x, z, y, r) => gateAt(T, x, z, y, r);
  // flame traps on the main road (walled circuits): a car over the plate lights jets a second later, for the
  // ones following; the grate covers 40 % of the road against one kerb (the other side the next time), so
  // there is always a way round; two per circuit, away from the start and from the shortcut forks
  T.traps = [];
  const TRAPS_AT = def.trapsAt || [[0.34, 1], [0.72, -1]], TRAP_GAP = Math.min(150, N / (TRAPS_AT.length * 2));
  if (!T.open) for (const [f, side] of TRAPS_AT) {
    let i = Math.floor(N * f);
    for (let k = 0; k < N / 4; k++, i = (i + 1) % N) {
      const far = q => { let d = Math.abs(i - q); return Math.min(d, N - d); };
      if (far(0) > 90 && T.cuts.every(sc => far(sc.a) > 45 && far(sc.b) > 45) && (def.drums || []).every(d => far(d[0]) > 25) && T.traps.every(t => far(t.i) > TRAP_GAP)) break;
    }
    const w = C.HALF_W * 0.8, lat = side * (C.HALF_W - w / 2 - 0.2);
    T.traps.push({ i, x: PX[i] + NX[i] * lat, z: PZ[i] + NZ[i] * lat, y: H ? H[i] : 0, tx: TX[i], tz: TZ[i], half: w / 2, side, st: 0, t: 0, cd: 0, by: -1 });
  }
  T.strips = makeStrips(T, def);
  // service gates: a steel shutter instead of the barricade, that nobody can break; it rolls up for a
  // few seconds when the race leader drives past the fork, so the ones following can take the lane
  for (const k of def.svc || []) { const sc = T.cuts[k]; if (sc && sc.gate) { sc.gate.svc = true; sc.gate.trig = sc.a; } }
  const polys = (list, kind) => (list || []).map(pts => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    return { pts, kind, x0, x1, z0, z1 };
  });
  T.hazards = polys(def.water, 'water').concat(polys(def.voids, 'void'));
  T.hazardAt = (x, z) => {
    for (const p of T.hazards) {
      if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue;
      let inside = false; const P = p.pts;
      for (let a = 0, b = P.length - 1; a < P.length; b = a++) if ((P[a][1] > z) !== (P[b][1] > z) && x < (P[b][0] - P[a][0]) * (z - P[a][1]) / (P[b][1] - P[a][1]) + P[a][0]) inside = !inside;
      if (inside) return p.kind;
    }
    return null;
  };
  // concrete-and-steel drums standing on the road (a chicane): round obstacles
  T.drums = (def.drums || []).map(([i, lat]) => ({ i, lat, x: PX[i] + NX[i] * lat, z: PZ[i] + NZ[i] * lat, r: DRUM_R, y: H ? H[i] : 0 }));
  if (H) {
    // road height under a point: the main road, eased between samples, or a raised shortcut lane
    const hAt = (x, z, i) => {
      const f = clamp(((x - PX[i]) * TX[i] + (z - PZ[i]) * TZ[i]) / T.SEG, -1, 1), k = (i + (f < 0 ? -1 : 1) + N) % N;
      return H[i] + (H[k] - H[i]) * Math.abs(f);
    };
    const laneH = (sc, x, z, j) => {
      const f = clamp(((x - sc.PX[j]) * sc.TX[j] + (z - sc.PZ[j]) * sc.TZ[j]) / CUT_STEP, -1, 1), k = clamp(j + (f < 0 ? -1 : 1), 0, sc.M - 1);
      return sc.H[j] + (sc.H[k] - sc.H[j]) * Math.abs(f);
    };
    T.groundAt = (x, z, i) => {
      if (T.open) {
        const hz = T.hazards.length ? T.hazardAt(x, z) : null;
        if (hz) return hz === 'water' ? -1.4 : -40;
        const ni = T.nearest(x, z, i), out = Math.abs(T.lateral(x, z, ni)) - C.HALF_W - 0.4;
        let g = hAt(x, z, ni);
        if (T.cuts.length) { const h = T.inCut(x, z, 0); if (h && h.o <= 0.3 && out > 0) return laneH(h.sc, x, z, h.j); }
        return out > 0 ? Math.max(0, g - out / T.EMB) : g;
      }
      if (T.cuts.length) {
        const h = T.inCut(x, z, 0);
        // (i may be a car's progress index on a lane, not the sample under it: use the nearest one)
        const ni = T.nearest(x, z, i);
        if (h && h.o <= 0.3 && Math.abs(T.lateral(x, z, ni)) > C.HALF_W + 0.4) return laneH(h.sc, x, z, h.j);
        return hAt(x, z, ni);
      }
      return hAt(x, z, i);
    };
    // slope along the car's heading (rise per metre)
    T.gradAt = c => {
      const fx = Math.sin(c.h) * 1.5, fz = Math.cos(c.h) * 1.5;
      return (T.groundAt(c.x + fx, c.z + fz, c.idx) - T.groundAt(c.x - fx, c.z - fz, c.idx)) / 3;
    };
  }
  T.collide = (c, onWall, dt) => { (T.open ? collideOpen : collideWalls)(T, c, onWall); collideGates(T, c, onWall); updateProgress(T, c); if (H) trackVertical(T, c, onWall, dt); };
  // floor under a projectile (o.idx: its nearest-sample hint)
  T.floor = H ? o => T.groundAt(o.x, o.z, o.idx = T.nearest(o.x, o.z, o.idx, o.y)) : () => 0;
  // projectile vs walls; o carries a nearest-sample hint in o.idx
  T.blocked = (o, y) => {
    o.idx = T.nearest(o.x, o.z, o.idx, y);
    const g = H ? T.groundAt(o.x, o.z, o.idx) : 0;
    if (H) {
      if (y < g - 0.05) return true;                                    // into the road or the hillside
      if (T.roof[o.idx] && y > H[o.idx] + TUNNEL_H) return true;          // tunnel roof
      if (y > g + 5) for (const k of T.deckList) {                       // the bridge deck, from below
        if (y < H[k] - 2.6 || y > H[k] + 0.05) continue;
        const dx = o.x - PX[k], dz = o.z - PZ[k];
        if (Math.abs(dx * TX[k] + dz * TZ[k]) < T.SEG * 0.6 && Math.abs(dx * NX[k] + dz * NZ[k]) < C.HALF_W + 1.1) return true;
      }
    }
    for (const d of T.drums) if (y < d.y + 2.6 && (o.x - d.x) ** 2 + (o.z - d.z) ** 2 < d.r * d.r) return true;
    if (T.gates && T.gates.length && gateAt(T, o.x, o.z, y, 0.8)) return true;
    if (Math.abs(T.lateral(o.x, o.z, o.idx)) <= C.HALF_W + 0.4) return false;
    const h = T.cuts.length ? T.inCut(o.x, o.z, -0.4) : null;
    if (h && h.o <= 0) {   // on a shortcut: only its pillars (2.6 m tall) stop shots
      const py = h.sc.H ? h.sc.H[h.j] : 0;
      if (y < py + 2.6) for (const p of h.sc.posts) if (Math.abs(h.j - p.j) < 4 && (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < p.r * p.r) return true;
      return false;
    }
    return y < (H ? H[o.idx] : 0) + 1.4;   // walls are 1.3 m tall
  };
  T.pads = [];
  (def.pads || PAD_GROUPS).forEach((gi, g) => PAD_LAT.forEach((lat, k) => {
    T.pads.push({ type: PAD_ORDER[g % 3][k], gi, lat, x: PX[gi] + NX[gi] * lat, z: PZ[gi] + NZ[gi] * lat, y: H ? H[gi] : 0 });
  }));
  return T;
}

/* ---------- Arena: a yard with a deck on ramps, a tunnel under it, jump ramps, cover and barrels ----------
   Everything solid is a box footprint with a bottom and a top; the top can slope (ramps).
   A car can drive onto any top that is at most 0.9 above it; anything higher is a wall. */
const P = 3.6, TB = 3.0;   // platform height, tunnel ceiling
const ARENA = {
  W: 95, D: 70, WALL_H: 3,
  solids: [
    // two corner platforms, each with two ramps on different sides
    // (a short straight tunnel runs under each platform, beside its south/north ramp)
    { x0: 30, x1: 46, z0: 22, z1: 42, b: 0, h0: P, h1: P, k: 'deck' },
    { x0: 46, x1: 53, z0: 22, z1: 42, b: TB, h0: P, h1: P, k: 'deck', mouths: ['z0', 'z1'] },
    { x0: 53, x1: 54, z0: 22, z1: 42, b: 0, h0: P, h1: P, k: 'deck' },
    { x0: 14, x1: 30, z0: 28, z1: 36, b: 0, ax: 'x', a0: 30, a1: 14, h0: P, h1: 0 },
    { x0: 38, x1: 46, z0: 8, z1: 22, b: 0, ax: 'z', a0: 22, a1: 8, h0: P, h1: 0 },
    { x0: -46, x1: -30, z0: -42, z1: -22, b: 0, h0: P, h1: P, k: 'deck' },
    { x0: -53, x1: -46, z0: -42, z1: -22, b: TB, h0: P, h1: P, k: 'deck', mouths: ['z0', 'z1'] },
    { x0: -54, x1: -53, z0: -42, z1: -22, b: 0, h0: P, h1: P, k: 'deck' },
    // two bunkers with an L-shaped tunnel: enter on one side, turn, leave on another
    { x0: -54, x1: -30, z0: 22, z1: 26, b: 0, h0: P, h1: P, k: 'bunker' },
    { x0: -54, x1: -50, z0: 26, z1: 42, b: 0, h0: P, h1: P, k: 'bunker' },
    { x0: -42, x1: -30, z0: 34, z1: 42, b: 0, h0: P, h1: P, k: 'bunker' },
    { x0: -42, x1: -30, z0: 26, z1: 34, b: TB, h0: P, h1: P, k: 'bunker', mouths: ['x1'] },
    { x0: -50, x1: -42, z0: 26, z1: 42, b: TB, h0: P, h1: P, k: 'bunker', mouths: ['z1'] },
    { x0: 30, x1: 54, z0: -26, z1: -22, b: 0, h0: P, h1: P, k: 'bunker' },
    { x0: 50, x1: 54, z0: -42, z1: -26, b: 0, h0: P, h1: P, k: 'bunker' },
    { x0: 30, x1: 42, z0: -42, z1: -34, b: 0, h0: P, h1: P, k: 'bunker' },
    { x0: 30, x1: 42, z0: -34, z1: -26, b: TB, h0: P, h1: P, k: 'bunker', mouths: ['x0'] },
    { x0: 42, x1: 50, z0: -42, z1: -26, b: TB, h0: P, h1: P, k: 'bunker', mouths: ['z0'] },
    { x0: -30, x1: -14, z0: -36, z1: -28, b: 0, ax: 'x', a0: -30, a1: -14, h0: P, h1: 0 },
    { x0: -46, x1: -38, z0: -22, z1: -8, b: 0, ax: 'z', a0: -22, a1: -8, h0: P, h1: 0 },
    // central hill, reachable from all four sides (the shield waits on top)
    { x0: -6, x1: 6, z0: -6, z1: 6, b: 0, h0: 2, h1: 2 },
    { x0: 6, x1: 16, z0: -6, z1: 6, b: 0, ax: 'x', a0: 6, a1: 16, h0: 2, h1: 0 },
    { x0: -16, x1: -6, z0: -6, z1: 6, b: 0, ax: 'x', a0: -6, a1: -16, h0: 2, h1: 0 },
    { x0: -6, x1: 6, z0: 6, z1: 16, b: 0, ax: 'z', a0: 6, a1: 16, h0: 2, h1: 0 },
    { x0: -6, x1: 6, z0: -16, z1: -6, b: 0, ax: 'z', a0: -6, a1: -16, h0: 2, h1: 0 },
    // speed bumps (they throw you when taken fast)
    { x0: 62, x1: 68, z0: -6, z1: 6, b: 0, ax: 'x', a0: 62, a1: 68, h0: 0, h1: 1.2 }, { x0: 68, x1: 74, z0: -6, z1: 6, b: 0, ax: 'x', a0: 68, a1: 74, h0: 1.2, h1: 0 },
    { x0: -68, x1: -62, z0: -6, z1: 6, b: 0, ax: 'x', a0: -62, a1: -68, h0: 0, h1: 1.2 }, { x0: -74, x1: -68, z0: -6, z1: 6, b: 0, ax: 'x', a0: -68, a1: -74, h0: 1.2, h1: 0 },
    { x0: -6, x1: 6, z0: 44, z1: 50, b: 0, ax: 'z', a0: 44, a1: 50, h0: 0, h1: 1.2 }, { x0: -6, x1: 6, z0: 50, z1: 56, b: 0, ax: 'z', a0: 50, a1: 56, h0: 1.2, h1: 0 },
    { x0: -6, x1: 6, z0: -50, z1: -44, b: 0, ax: 'z', a0: -44, a1: -50, h0: 0, h1: 1.2 }, { x0: -6, x1: 6, z0: -56, z1: -50, b: 0, ax: 'z', a0: -50, a1: -56, h0: 1.2, h1: 0 },
    // jump ramps
    { x0: -82, x1: -74, z0: 24, z1: 36, b: 0, ax: 'z', a0: 24, a1: 36, h0: 0, h1: 1.8 },
    { x0: 74, x1: 82, z0: -36, z1: -24, b: 0, ax: 'z', a0: -24, a1: -36, h0: 0, h1: 1.8 },
    // low cover, mostly in the blind zone at the foot of the platforms
    { x0: 14, x1: 26, z0: 50.5, z1: 53.5, b: 0, h0: 2.4, h1: 2.4 }, { x0: -26, x1: -14, z0: -53.5, z1: -50.5, b: 0, h0: 2.4, h1: 2.4 },
    { x0: 60.5, x1: 63.5, z0: -28, z1: -16, b: 0, h0: 2.4, h1: 2.4 }, { x0: -63.5, x1: -60.5, z0: 16, z1: 28, b: 0, h0: 2.4, h1: 2.4 },
    { x0: -28, x1: -20, z0: 16, z1: 19, b: 0, h0: 2.4, h1: 2.4 }, { x0: 20, x1: 28, z0: -19, z1: -16, b: 0, h0: 2.4, h1: 2.4 },
    { x0: 60, x1: 62.5, z0: 28, z1: 38, b: 0, h0: 2.4, h1: 2.4 }, { x0: -62.5, x1: -60, z0: -38, z1: -28, b: 0, h0: 2.4, h1: 2.4 },   // (6 m from the platforms: a narrower gap trapped cars)
    { x0: -77, x1: -67, z0: -53.5, z1: -50.5, b: 0, h0: 2.4, h1: 2.4 }, { x0: 67, x1: 77, z0: 50.5, z1: 53.5, b: 0, h0: 2.4, h1: 2.4 },
    { x0: -5, x1: 5, z0: 29, z1: 31.5, b: 0, h0: 2.4, h1: 2.4 }, { x0: -5, x1: 5, z0: -31.5, z1: -29, b: 0, h0: 2.4, h1: 2.4 }
  ],
  // burning vents on the platform tops: 2 s warning then 3 s of fire, every 20 s
  vents: [{ x0: 30, x1: 54, z0: 22, z1: 42, y: P }, { x0: -54, x1: -30, z0: -42, z1: -22, y: P }],
  barrels: [[10, -10, 0], [-10, 10, 0], [18, 22, 0], [-18, -22, 0], [57, 16, 0], [-57, -16, 0], [35, -46, 0], [-35, 46, 0], [84, 10, 0], [-84, -10, 0],
    [42, 32, P], [-42, -32, P], [88, -62, 0], [-88, 62, 0]],
  pads: [
    { type: 'shield', x: 0, z: 0, y: 2 },
    { type: 'rocket', x: 48, z: 38, y: P }, { type: 'rocket', x: -48, z: -38, y: P }, { type: 'rocket', x: 84, z: 0, y: 0 }, { type: 'rocket', x: -84, z: 0, y: 0 },
    { type: 'repair', x: -46, z: 30, y: 0 }, { type: 'repair', x: 46, z: -30, y: 0 },
    { type: 'item', x: 0, z: 62, y: 0 }, { type: 'item', x: 0, z: -62, y: 0 }, { type: 'item', x: -45, z: 0, y: 0 }, { type: 'item', x: 45, z: 0, y: 0 }
  ],
  spawns: [[-85, -60], [85, 60], [-85, 60], [85, -60], [-30, -62], [30, 62], [30, -62], [-30, 62]],
  // routes the AI can follow (deck: over a platform, avoided while the vents burn)
  routes: [
    { deck: true, pts: [[6, 32], [22, 32], [42, 32], [42, 20], [42, 2]] }, { deck: true, pts: [[42, 2], [42, 20], [42, 32], [22, 32], [6, 32]] },
    { deck: true, pts: [[-6, -32], [-22, -32], [-42, -32], [-42, -20], [-42, -2]] }, { deck: true, pts: [[-42, -2], [-42, -20], [-42, -32], [-22, -32], [-6, -32]] },
    { pts: [[26, 0], [10, 0], [0, 0], [-10, 0], [-26, 0]] }, { pts: [[-26, 0], [-10, 0], [0, 0], [10, 0], [26, 0]] },
    { pts: [[0, 24], [0, 10], [0, 0], [0, -10], [0, -24]] }, { pts: [[0, -24], [0, -10], [0, 0], [0, 10], [0, 24]] },
    { pts: [[50, 0], [82, 0]] }, { pts: [[-50, 0], [-82, 0]] }, { pts: [[0, 38], [0, 64]] }, { pts: [[0, -38], [0, -64]] },
    { pts: [[-78, 12], [-78, 40], [-78, 56]] }, { pts: [[78, -12], [78, -40], [78, -56]] },
    { pts: [[-20, 30], [-38, 30], [-46, 30], [-46, 42], [-46, 52]] }, { pts: [[-46, 52], [-46, 42], [-46, 30], [-38, 30], [-20, 30]] },
    { pts: [[20, -30], [38, -30], [46, -30], [46, -42], [46, -52]] }, { pts: [[46, -52], [46, -42], [46, -30], [38, -30], [20, -30]] },
    { pts: [[49.5, 12], [49.5, 32], [49.5, 52]] }, { pts: [[49.5, 52], [49.5, 32], [49.5, 12]] },
    { pts: [[-49.5, -12], [-49.5, -32], [-49.5, -52]] }, { pts: [[-49.5, -52], [-49.5, -32], [-49.5, -12]] }
  ],
  exits: [[[6, 32], [42, 2]], [[-6, -32], [-42, -2]]]
};
// "Le Dépôt": a square yard cut into lanes by container walls laid out as a pinwheel,
// low walls you can shoot over, a bridge in the middle with the shield, two jump ramps
const DEPOT = {
  mode: 'arena', id: 'depot', W: 80, D: 80, WALL_H: 3,
  solids: [
    { x0: -36, x1: -10, z0: 16, z1: 19, b: 0, h0: 2.7, h1: 2.7, k: 'cont' }, { x0: 10, x1: 36, z0: -19, z1: -16, b: 0, h0: 2.7, h1: 2.7, k: 'cont' },
    { x0: 16, x1: 19, z0: 10, z1: 36, b: 0, h0: 2.7, h1: 2.7, k: 'cont' }, { x0: -19, x1: -16, z0: -36, z1: -10, b: 0, h0: 2.7, h1: 2.7, k: 'cont' },
    { x0: -48, x1: -45, z0: 30, z1: 52, b: 0, h0: 2.7, h1: 2.7, k: 'cont' }, { x0: 45, x1: 48, z0: -52, z1: -30, b: 0, h0: 2.7, h1: 2.7, k: 'cont' },
    { x0: 30, x1: 52, z0: 45, z1: 48, b: 0, h0: 2.7, h1: 2.7, k: 'cont' }, { x0: -52, x1: -30, z0: -48, z1: -45, b: 0, h0: 2.7, h1: 2.7, k: 'cont' },
    { x0: -62, x1: -56, z0: -6, z1: 6, b: 0, h0: 2.7, h1: 2.7, k: 'cont' }, { x0: 56, x1: 62, z0: -6, z1: 6, b: 0, h0: 2.7, h1: 2.7, k: 'cont' },
    { x0: -6, x1: 6, z0: 56, z1: 62, b: 0, h0: 2.7, h1: 2.7, k: 'cont' }, { x0: -6, x1: 6, z0: -62, z1: -56, b: 0, h0: 2.7, h1: 2.7, k: 'cont' },
    // low walls: they stop cars, shots fly over them
    { x0: 24, x1: 34, z0: 24, z1: 25.5, b: 0, h0: 1.2, h1: 1.2 }, { x0: -34, x1: -24, z0: -25.5, z1: -24, b: 0, h0: 1.2, h1: 1.2 },
    { x0: -34, x1: -24, z0: 26, z1: 27.5, b: 0, h0: 1.2, h1: 1.2 }, { x0: 24, x1: 34, z0: -27.5, z1: -26, b: 0, h0: 1.2, h1: 1.2 },
    { x0: 64, x1: 65.5, z0: 40, z1: 56, b: 0, h0: 1.2, h1: 1.2 }, { x0: -65.5, x1: -64, z0: -56, z1: -40, b: 0, h0: 1.2, h1: 1.2 },
    // central bridge (shield on top), ramps east and west
    { x0: -5, x1: 5, z0: -5, z1: 5, b: 0, h0: 2.2, h1: 2.2, k: 'deck' },
    { x0: 5, x1: 16, z0: -5, z1: 5, b: 0, ax: 'x', a0: 5, a1: 16, h0: 2.2, h1: 0 }, { x0: -16, x1: -5, z0: -5, z1: 5, b: 0, ax: 'x', a0: -5, a1: -16, h0: 2.2, h1: 0 },
    // jump ramps
    { x0: 64, x1: 72, z0: 14, z1: 24, b: 0, ax: 'z', a0: 14, a1: 24, h0: 0, h1: 1.8 }, { x0: -72, x1: -64, z0: -24, z1: -14, b: 0, ax: 'z', a0: -14, a1: -24, h0: 0, h1: 1.8 }
  ],
  vents: [], exits: [],
  barrels: [[24, 8, 0], [-24, -8, 0], [44, 20, 0], [-44, -20, 0], [20, -44, 0], [-20, 44, 0], [70, 60, 0], [-70, -60, 0], [8, 40, 0], [-8, -40, 0]],
  pads: [
    { type: 'shield', x: 0, z: 0, y: 2.2 },
    { type: 'rocket', x: 30, z: 32, y: 0 }, { type: 'rocket', x: -30, z: -32, y: 0 }, { type: 'rocket', x: -68, z: 68, y: 0 }, { type: 'rocket', x: 68, z: -68, y: 0 },
    { type: 'repair', x: -30, z: 34, y: 0 }, { type: 'repair', x: 30, z: -34, y: 0 },
    { type: 'item', x: 0, z: 70, y: 0 }, { type: 'item', x: 0, z: -70, y: 0 }, { type: 'item', x: 72, z: 0, y: 0 }, { type: 'item', x: -72, z: 0, y: 0 }
  ],
  spawns: [[-70, -70], [70, 70], [-70, 70], [70, -70], [-20, -72], [20, 72], [-72, 30], [72, -30]],
  routes: [{ pts: [[-26, 0], [-10, 0], [0, 0], [10, 0], [26, 0]] }, { pts: [[26, 0], [10, 0], [0, 0], [-10, 0], [-26, 0]] }]
};
// "La Fonderie": two long gantries cross the hall, each a bridge you can drive over (fire grates on top)
// or under (a tunnel); between them a casting pit with the shield behind low walls; furnaces and ingot
// stacks for cover on the outer strips; jump ramps off the side walls.
const FONDERIE = {
  mode: 'arena', id: 'fonderie', W: 92, D: 66, WALL_H: 3.5, floor: 0x3a3430, night: false,
  solids: [
    // north gantry: a tunnel slab in the middle, solid piers at its ends, ramps down to the floor
    { x0: -26, x1: 26, z0: 16, z1: 26, b: TB, h0: P, h1: P, k: 'deck', mouths: ['z0', 'z1'] },
    { x0: -30, x1: -26, z0: 16, z1: 26, b: 0, h0: P, h1: P, k: 'deck' }, { x0: 26, x1: 30, z0: 16, z1: 26, b: 0, h0: P, h1: P, k: 'deck' },
    { x0: 30, x1: 46, z0: 16, z1: 26, b: 0, ax: 'x', a0: 30, a1: 46, h0: P, h1: 0 }, { x0: -46, x1: -30, z0: 16, z1: 26, b: 0, ax: 'x', a0: -30, a1: -46, h0: P, h1: 0 },
    // south gantry
    { x0: -26, x1: 26, z0: -26, z1: -16, b: TB, h0: P, h1: P, k: 'deck', mouths: ['z0', 'z1'] },
    { x0: -30, x1: -26, z0: -26, z1: -16, b: 0, h0: P, h1: P, k: 'deck' }, { x0: 26, x1: 30, z0: -26, z1: -16, b: 0, h0: P, h1: P, k: 'deck' },
    { x0: 30, x1: 46, z0: -26, z1: -16, b: 0, ax: 'x', a0: 30, a1: 46, h0: P, h1: 0 }, { x0: -46, x1: -30, z0: -26, z1: -16, b: 0, ax: 'x', a0: -30, a1: -46, h0: P, h1: 0 },
    // casting pit: low walls around the shield, open at the four corners (shots fly over them)
    { x0: -6, x1: 6, z0: 8, z1: 9.5, b: 0, h0: 1.2, h1: 1.2 }, { x0: -6, x1: 6, z0: -9.5, z1: -8, b: 0, h0: 1.2, h1: 1.2 },
    { x0: 10, x1: 11.5, z0: -3, z1: 3, b: 0, h0: 1.2, h1: 1.2 }, { x0: -11.5, x1: -10, z0: -3, z1: 3, b: 0, h0: 1.2, h1: 1.2 },
    // furnaces: tall blocks between the gantry ends and the walls
    { x0: 54, x1: 62, z0: -5, z1: 5, b: 0, h0: 5, h1: 5, k: 'furnace' }, { x0: -62, x1: -54, z0: -5, z1: 5, b: 0, h0: 5, h1: 5, k: 'furnace' },
    { x0: 22, x1: 28, z0: -4, z1: 4, b: 0, h0: 4, h1: 4, k: 'furnace' }, { x0: -28, x1: -22, z0: -4, z1: 4, b: 0, h0: 4, h1: 4, k: 'furnace' },
    // ingot stacks on the outer strips
    { x0: -40, x1: -30, z0: 40, z1: 43, b: 0, h0: 2.4, h1: 2.4 }, { x0: 30, x1: 40, z0: -43, z1: -40, b: 0, h0: 2.4, h1: 2.4 },
    { x0: 8, x1: 11, z0: 36, z1: 48, b: 0, h0: 2.4, h1: 2.4 }, { x0: -11, x1: -8, z0: -48, z1: -36, b: 0, h0: 2.4, h1: 2.4 },
    { x0: 50, x1: 60, z0: 40, z1: 43, b: 0, h0: 2.4, h1: 2.4 }, { x0: -60, x1: -50, z0: -43, z1: -40, b: 0, h0: 2.4, h1: 2.4 },
    { x0: -26, x1: -16, z0: 52, z1: 55, b: 0, h0: 2.4, h1: 2.4 }, { x0: 16, x1: 26, z0: -55, z1: -52, b: 0, h0: 2.4, h1: 2.4 },
    { x0: 70, x1: 73, z0: 20, z1: 32, b: 0, h0: 2.4, h1: 2.4 }, { x0: -73, x1: -70, z0: -32, z1: -20, b: 0, h0: 2.4, h1: 2.4 },
    // jump ramps along the long walls
    { x0: -6, x1: 6, z0: 46, z1: 54, b: 0, ax: 'z', a0: 46, a1: 54, h0: 0, h1: 1.8 }, { x0: -6, x1: 6, z0: -54, z1: -46, b: 0, ax: 'z', a0: -46, a1: -54, h0: 0, h1: 1.8 },
    { x0: 78, x1: 86, z0: -36, z1: -26, b: 0, ax: 'x', a0: 78, a1: 86, h0: 0, h1: 1.8 }, { x0: -86, x1: -78, z0: 26, z1: 36, b: 0, ax: 'x', a0: -78, a1: -86, h0: 0, h1: 1.8 }
  ],
  vents: [{ x0: -28, x1: 28, z0: 16, z1: 26, y: P }, { x0: -28, x1: 28, z0: -26, z1: -16, y: P }],
  exits: [[[50, 21], [-50, 21]], [[50, -21], [-50, -21]]],
  barrels: [[16, 6, 0], [-16, -6, 0], [0, 30, 0], [0, -30, 0], [40, 8, 0], [-40, -8, 0], [64, 52, 0], [-64, -52, 0], [80, 0, 0], [-80, 0, 0], [12, 21, P], [-12, -21, P]],
  pads: [
    { type: 'shield', x: 0, z: 0, y: 0 },
    { type: 'rocket', x: 0, z: 21, y: P }, { type: 'rocket', x: 0, z: -21, y: P }, { type: 'rocket', x: 74, z: 0, y: 0 }, { type: 'rocket', x: -74, z: 0, y: 0 },
    { type: 'repair', x: -45, z: 52, y: 0 }, { type: 'repair', x: 45, z: -52, y: 0 },
    { type: 'item', x: 40, z: 0, y: 0 }, { type: 'item', x: -40, z: 0, y: 0 }, { type: 'item', x: 30, z: 52, y: 0 }, { type: 'item', x: -30, z: -52, y: 0 }
  ],
  spawns: [[-80, -55], [80, 55], [-80, 55], [80, -55], [-30, -58], [30, 58], [30, -40], [-30, 40]],
  routes: [
    { deck: true, pts: [[52, 21], [38, 21], [20, 21], [0, 21], [-20, 21], [-38, 21], [-52, 21]] }, { deck: true, pts: [[-52, 21], [-38, 21], [-20, 21], [0, 21], [20, 21], [38, 21], [52, 21]] },
    { deck: true, pts: [[52, -21], [38, -21], [20, -21], [0, -21], [-20, -21], [-38, -21], [-52, -21]] }, { deck: true, pts: [[-52, -21], [-38, -21], [-20, -21], [0, -21], [20, -21], [38, -21], [52, -21]] },
    { pts: [[0, 40], [0, 21], [0, 12]] }, { pts: [[0, -40], [0, -21], [0, -12]] }, { pts: [[14, 12], [14, 21], [14, 36]] }, { pts: [[-14, -12], [-14, -21], [-14, -36]] },
    { pts: [[0, 36], [0, 58]] }, { pts: [[0, -36], [0, -58]] }, { pts: [[68, -31], [84, -31]] }, { pts: [[-68, 31], [-84, 31]] }
  ]
};
// "La Casse": a scrapyard by day. Piles of wrecks cut it into narrow alleys, two crane platforms in opposite
// corners (rockets on top), a mound of crushed cars in the middle with the shield, tyre walls to shoot over
// and four jump ramps that throw you into the centre.
const CASSE = {
  mode: 'arena', id: 'casse', W: 82, D: 82, WALL_H: 3, floor: 0x5b4f40, night: false,
  solids: [
    // crane platforms (NE, SW), each with two ramps
    { x0: 46, x1: 66, z0: 46, z1: 66, b: 0, h0: P, h1: P, k: 'deck' },
    { x0: 30, x1: 46, z0: 52, z1: 60, b: 0, ax: 'x', a0: 46, a1: 30, h0: P, h1: 0 }, { x0: 52, x1: 60, z0: 30, z1: 46, b: 0, ax: 'z', a0: 46, a1: 30, h0: P, h1: 0 },
    { x0: -66, x1: -46, z0: -66, z1: -46, b: 0, h0: P, h1: P, k: 'deck' },
    { x0: -46, x1: -30, z0: -60, z1: -52, b: 0, ax: 'x', a0: -46, a1: -30, h0: P, h1: 0 }, { x0: -60, x1: -52, z0: -46, z1: -30, b: 0, ax: 'z', a0: -46, a1: -30, h0: P, h1: 0 },
    // the mound of crushed cars, reachable from all four sides
    { x0: -5, x1: 5, z0: -5, z1: 5, b: 0, h0: 1.8, h1: 1.8, k: 'deck' },
    { x0: 5, x1: 13, z0: -5, z1: 5, b: 0, ax: 'x', a0: 5, a1: 13, h0: 1.8, h1: 0 }, { x0: -13, x1: -5, z0: -5, z1: 5, b: 0, ax: 'x', a0: -5, a1: -13, h0: 1.8, h1: 0 },
    { x0: -5, x1: 5, z0: 5, z1: 13, b: 0, ax: 'z', a0: 5, a1: 13, h0: 1.8, h1: 0 }, { x0: -5, x1: 5, z0: -13, z1: -5, b: 0, ax: 'z', a0: -5, a1: -13, h0: 1.8, h1: 0 },
    // piles of wrecks: the alleys
    { x0: 18, x1: 22, z0: 14, z1: 30, b: 0, h0: 2.6, h1: 2.6, k: 'wreck' }, { x0: -22, x1: -18, z0: -30, z1: -14, b: 0, h0: 2.6, h1: 2.6, k: 'wreck' },
    { x0: -30, x1: -14, z0: 18, z1: 22, b: 0, h0: 2.6, h1: 2.6, k: 'wreck' }, { x0: 14, x1: 30, z0: -22, z1: -18, b: 0, h0: 2.6, h1: 2.6, k: 'wreck' },
    { x0: 34, x1: 38, z0: -4, z1: 14, b: 0, h0: 2.6, h1: 2.6, k: 'wreck' },
    // a fishing boat run aground in the yard
    { x0: -40, x1: -34, z0: -18, z1: 4, b: 0, h0: 3, h1: 3, k: 'boat' },
    { x0: -14, x1: 4, z0: 34, z1: 38, b: 0, h0: 2.6, h1: 2.6, k: 'wreck' }, { x0: -4, x1: 14, z0: -38, z1: -34, b: 0, h0: 2.6, h1: 2.6, k: 'wreck' },
    { x0: -58, x1: -40, z0: 36, z1: 40, b: 0, h0: 2.6, h1: 2.6, k: 'wreck' }, { x0: 40, x1: 58, z0: -40, z1: -36, b: 0, h0: 2.6, h1: 2.6, k: 'wreck' },
    { x0: -40, x1: -36, z0: 50, z1: 68, b: 0, h0: 2.6, h1: 2.6, k: 'wreck' }, { x0: 36, x1: 40, z0: -68, z1: -50, b: 0, h0: 2.6, h1: 2.6, k: 'wreck' },
    { x0: 54, x1: 70, z0: 4, z1: 8, b: 0, h0: 2.6, h1: 2.6, k: 'wreck' }, { x0: -70, x1: -54, z0: -8, z1: -4, b: 0, h0: 2.6, h1: 2.6, k: 'wreck' },
    { x0: 10, x1: 26, z0: 60, z1: 64, b: 0, h0: 2.6, h1: 2.6, k: 'wreck' }, { x0: -26, x1: -10, z0: -64, z1: -60, b: 0, h0: 2.6, h1: 2.6, k: 'wreck' },
    // tyre walls: low, shots go over
    { x0: 24, x1: 32, z0: 34, z1: 35.5, b: 0, h0: 1.2, h1: 1.2, k: 'tyre' }, { x0: -32, x1: -24, z0: -35.5, z1: -34, b: 0, h0: 1.2, h1: 1.2, k: 'tyre' },
    { x0: -35.5, x1: -34, z0: 24, z1: 32, b: 0, h0: 1.2, h1: 1.2, k: 'tyre' }, { x0: 34, x1: 35.5, z0: -32, z1: -24, b: 0, h0: 1.2, h1: 1.2, k: 'tyre' },
    { x0: -62, x1: -54, z0: 58, z1: 59.5, b: 0, h0: 1.2, h1: 1.2, k: 'tyre' }, { x0: 54, x1: 62, z0: -59.5, z1: -58, b: 0, h0: 1.2, h1: 1.2, k: 'tyre' },
    // jump ramps aimed at the centre
    { x0: 70, x1: 78, z0: -26, z1: -16, b: 0, ax: 'x', a0: 78, a1: 70, h0: 0, h1: 1.8 }, { x0: -78, x1: -70, z0: 16, z1: 26, b: 0, ax: 'x', a0: -78, a1: -70, h0: 0, h1: 1.8 },
    { x0: 16, x1: 26, z0: -78, z1: -70, b: 0, ax: 'z', a0: -78, a1: -70, h0: 0, h1: 1.8 }, { x0: -26, x1: -16, z0: 70, z1: 78, b: 0, ax: 'z', a0: 78, a1: 70, h0: 0, h1: 1.8 }
  ],
  vents: [], exits: [],
  barrels: [[24, 8, 0], [-24, -8, 0], [8, 24, 0], [-8, -24, 0], [46, 20, 0], [-46, -20, 0], [64, -66, 0], [-64, 66, 0], [56, 56, P], [-56, -56, P], [0, 50, 0], [0, -50, 0]],
  pads: [
    { type: 'shield', x: 0, z: 0, y: 1.8 },
    { type: 'rocket', x: 58, z: 58, y: P }, { type: 'rocket', x: -58, z: -58, y: P }, { type: 'rocket', x: 66, z: -48, y: 0 }, { type: 'rocket', x: -66, z: 48, y: 0 },
    { type: 'repair', x: 26, z: 26, y: 0 }, { type: 'repair', x: -26, z: -26, y: 0 },
    { type: 'item', x: 48, z: 0, y: 0 }, { type: 'item', x: -48, z: 0, y: 0 }, { type: 'item', x: 0, z: 48, y: 0 }, { type: 'item', x: 0, z: -48, y: 0 }
  ],
  spawns: [[-72, -30], [72, 30], [-72, 72], [72, -72], [-30, 72], [30, -72], [72, 72], [-72, -72]],
  routes: [
    { deck: true, pts: [[24, 56], [38, 56], [56, 56], [56, 38], [56, 24]] }, { deck: true, pts: [[56, 24], [56, 38], [56, 56], [38, 56], [24, 56]] },
    { deck: true, pts: [[-24, -56], [-38, -56], [-56, -56], [-56, -38], [-56, -24]] }, { deck: true, pts: [[-56, -24], [-56, -38], [-56, -56], [-38, -56], [-24, -56]] },
    { pts: [[20, 0], [9, 0], [0, 0], [-9, 0], [-20, 0]] }, { pts: [[0, 20], [0, 9], [0, 0], [0, -9], [0, -20]] },
    { pts: [[66, -21], [50, -21]] }, { pts: [[-66, 21], [-50, 21]] }, { pts: [[21, -66], [21, -50]] }, { pts: [[-21, 66], [-21, 50]] }
  ]
};
const ARENA_DEFS = { cour: ARENA, depot: DEPOT, fonderie: FONDERIE, casse: CASSE };
const ARENAS = { cour: { name: 'La Cour', desc: 'Plateformes aux grilles brûlantes, bunkers à tunnels, colline centrale.' }, depot: { name: 'Le Dépôt', desc: 'Murs de conteneurs en moulinet, passerelle centrale, murets où l’on tire par-dessus.' },
  fonderie: { name: 'La Fonderie', desc: 'Deux passerelles brûlantes à franchir par-dessus ou par-dessous, une fosse de coulée au centre, des fourneaux pour se cacher.' },
  casse: { name: 'La Casse', desc: 'De jour, des allées étroites entre les tas d’épaves, deux grues en hauteur, une butte de voitures broyées au centre.' },
  ring: { name: 'Arène ronde', desc: 'Un grand cercle sans obstacle : rien pour se cacher, tout dans l’esquive.' } };
// which maps each mode offers (the first is the default)
const MAP_LIST = { race: Object.keys(TRACKS), arena: Object.keys(ARENAS), ball: ['stadium'], hill: Object.keys(ARENAS), surv: Object.keys(ARENAS), train: Object.keys(ARENAS), mech: Object.keys(TRACKS) };
// king of the hill and survival are played on the arena maps: which map family a mode/map pair uses
// (the round arena is one of the arena maps, but built differently: its own family 'ring')
const mapMode = (mode, id) => mode === 'mech' ? 'race' : mode === 'arena' || mode === 'hill' || mode === 'surv' || mode === 'train' ? (id === 'ring' ? 'ring' : 'arena') : mode;
const MAP_NAMES = { stadium: 'Stade' };
for (const k in TRACKS) MAP_NAMES[k] = TRACKS[k].name;
for (const k in ARENAS) MAP_NAMES[k] = ARENAS[k].name;
const cleanMap = (mode, id) => (MAP_LIST[mode] || MAP_LIST.race).includes(id) ? id : (MAP_LIST[mode] || MAP_LIST.race)[0];
// the lobby's choice may also be 'random': a map drawn at each start (never the one just played, when there is a choice)
const cleanMapChoice = (mode, id) => id === 'random' && (MAP_LIST[mode] || []).length > 1 ? 'random' : cleanMap(mode, id);
const pickMap = (mode, id, last, rnd = Math.random) => {
  if (id !== 'random') return cleanMap(mode, id);
  const L = MAP_LIST[mode] || MAP_LIST.race, pool = L.length > 1 ? L.filter(m => m !== last) : L;
  return pool[Math.floor(rnd() * pool.length) % pool.length];
};
// one builder for every map of every mode
function buildMap(THREE, mode, id) {
  id = cleanMap(mode, id); mode = mapMode(mode, id);
  if (mode === 'race') return buildTrack(THREE, id);
  if (mode === 'ring') return buildRing();
  if (mode === 'ball') return buildStadium();
  return buildArena(ARENA_DEFS[id] || ARENA);
}
function solidTop(s, x, z) {
  if (!s.ax) return s.h1;
  const t = clamp(((s.ax === 'z' ? z : x) - s.a0) / (s.a1 - s.a0), 0, 1);
  return s.h0 + (s.h1 - s.h0) * t;
}
// round arena: nothing to hide behind, just a wide flat bowl to dodge in
const RING_R = 90;
const RING = {
  mode: 'ring', W: 62, D: 62, R: RING_R, WALL_H: 3, solids: [], barrels: [], vents: [], exits: [], routes: [],
  pads: [
    { type: 'shield', x: 0, z: 0, y: 0 },
    ...[0, 1, 2, 3].map(k => ({ type: 'rocket', x: Math.sin(k * PI / 2 + PI / 4) * 42, z: Math.cos(k * PI / 2 + PI / 4) * 42, y: 0 })),
    ...[0, 1, 2, 3].map(k => ({ type: k === 1 || k === 3 ? 'item' : 'repair', x: Math.sin(k * PI / 2) * 66, z: Math.cos(k * PI / 2) * 66, y: 0 }))
  ],
  spawns: [0, 1, 2, 3, 4, 5, 6, 7].map(k => [Math.sin(k * PI / 4 + PI / 8) * 74, Math.cos(k * PI / 4 + PI / 8) * 74])
};
// stadium for the ball mode: a walled pitch with a goal at each end (x = ±W)
const STADIUM = {
  mode: 'ball', W: 72, D: 46, WALL_H: 4, GW: 10, GH: 6, GD: 7, solids: [], barrels: [], vents: [], exits: [], routes: [], pads: [], spawns: [[-30, 0], [30, 0]],
  kick: [[[-30, 0], [-44, -16], [-44, 16]], [[30, 0], [44, 16], [44, -16]]]
};
function buildRing() { return buildArena(RING); }
function buildStadium() { return buildArena(STADIUM); }
function buildArena(def) {
  def = def || ARENA;
  const A = { floor: def.floor, night: def.night, kind: 'arena', id: def.id || (def.mode === 'arena' || !def.mode ? 'cour' : def.mode === 'ring' ? 'ring' : 'stadium'), mode: def.mode || 'arena', W: def.W, D: def.D, R: def.R || 0, WALL_H: def.WALL_H, solids: def.solids, barrels: def.barrels, spawns: def.spawns, vents: def.vents, exits: def.exits };
  if (def.mode === 'ball') Object.assign(A, { ball: true, jump: true, GW: def.GW, GH: def.GH, GD: def.GD, kick: def.kick });
  A.pads = def.pads.map(p => Object.assign({ gi: 0, lat: 0 }, p));
  // is (x, z) on the floor, at least m away from the outer wall?
  A.inside = A.R ? (x, z, m) => x * x + z * z < (A.R - m) * (A.R - m) : (x, z, m) => Math.abs(x) < A.W - m && Math.abs(z) < A.D - m;
  const RW = 1.4, GRAV = 25;
  // highest drivable top under (x, z) not above maxY
  A.surface = (x, z, maxY) => {
    let h = 0;
    for (const s of A.solids) {
      if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue;
      const t = solidTop(s, x, z);
      if (t <= maxY && t > h) h = t;
    }
    return h;
  };
  // a solid too tall to drive onto, overlapping the car's body at height y
  A.wallAt = (x, z, y) => {
    for (const s of A.solids) {
      const cx = clamp(x, s.x0, s.x1), cz = clamp(z, s.z0, s.z1);
      if ((x - cx) ** 2 + (z - cz) ** 2 >= RW * RW) continue;
      if (s.b < y + 1.8 && solidTop(s, cx, cz) > y + 0.9) return true;
    }
    return false;
  };
  A.collide = (c, onWall, dt) => {
    const y = c.y || 0;
    if (A.wallAt(c.x, c.z, y)) {
      let vn;
      if (!A.wallAt(c.x, c.pz, y)) { c.z = c.pz; vn = Math.abs(c.vz); c.vz *= -0.3; }
      else if (!A.wallAt(c.px, c.z, y)) { c.x = c.px; vn = Math.abs(c.vx); c.vx *= -0.3; }
      else { c.x = c.px; c.z = c.pz; vn = Math.hypot(c.vx, c.vz); c.vx *= -0.3; c.vz *= -0.3; }
      if (onWall && vn > 0.5) onWall(c, vn, c.x, c.z);
    }
    // still overlapping (pushed in by a crash or an explosion): move out along the shallowest side
    for (let k = 0; k < 3 && A.wallAt(c.x, c.z, y); k++) {
      for (const s of A.solids) {
        const cx = clamp(c.x, s.x0, s.x1), cz = clamp(c.z, s.z0, s.z1);
        if ((c.x - cx) ** 2 + (c.z - cz) ** 2 >= RW * RW || !(s.b < y + 1.8 && solidTop(s, cx, cz) > y + 0.9)) continue;
        const outs = [[c.x - (s.x0 - RW), -1, 0], [(s.x1 + RW) - c.x, 1, 0], [c.z - (s.z0 - RW), 0, -1], [(s.z1 + RW) - c.z, 0, 1]];
        outs.sort((a, b) => a[0] - b[0]);
        const [d, nx, nz] = outs[0];
        c.x += nx * (d + 0.01); c.z += nz * (d + 0.01);
        const vn = -(c.vx * nx + c.vz * nz); if (vn > 0) { c.vx += nx * vn; c.vz += nz * vn; }
      }
    }
    if (A.R) {
      const r = Math.hypot(c.x, c.z), lim = A.R - 1.6;
      if (r > lim) {
        const nx = c.x / r, nz = c.z / r; c.x = nx * lim; c.z = nz * lim;
        const vn = c.vx * nx + c.vz * nz;
        if (vn > 0) { c.vx -= nx * vn * 1.4; c.vz -= nz * vn * 1.4; }
        if (onWall && vn > 0.5) onWall(c, vn, nx * A.R, nz * A.R);
      }
    }
    const lx = A.R ? 1e9 : A.W - 1.6, lz = A.R ? 1e9 : A.D - 1.6;
    const bounce = (axis, lim, sign) => {
      c[axis] = lim * sign; const v = axis === 'x' ? 'vx' : 'vz';
      const vn = Math.abs(c[v]); if (c[v] * sign > 0) c[v] *= -0.4;
      if (onWall && vn > 0.5) onWall(c, vn, axis === 'x' ? A.W * sign : c.x, axis === 'z' ? A.D * sign : c.z);
    };
    if (c.x > lx) bounce('x', lx, 1); else if (c.x < -lx) bounce('x', lx, -1);
    if (c.z > lz) bounce('z', lz, 1); else if (c.z < -lz) bounce('z', lz, -1);
    // vertical: follow the ground, or fly and fall when it drops away
    if (!c.air) {
      const sh = A.surface(c.x, c.z, y + 0.9);
      if (sh >= y - 0.25) { c.vy = dt > 0 ? clamp((sh - y) / dt, -20, 20) : 0; c.y = sh; }
      else c.air = true;
    }
    if (c.air && dt > 0) {
      const prev = c.y;
      c.vy -= GRAV * dt; c.y += c.vy * dt;
      const ground = A.surface(c.x, c.z, prev + 0.3);
      if (c.y <= ground) {
        const impact = -c.vy;
        c.y = ground; c.vy = 0; c.air = false;
        if (onWall && impact > 12) onWall(c, impact - 5, c.x, c.z);
      }
    }
  };
  A.blocked = (o, y) => {
    if (y < A.WALL_H && !A.inside(o.x, o.z, 0.2)) return true;
    for (const s of A.solids) {
      if (o.x < s.x0 || o.x > s.x1 || o.z < s.z0 || o.z > s.z1) continue;
      if (y > s.b && y < solidTop(s, o.x, o.z)) return true;
    }
    return false;
  };
  // can a car at height y drive in a straight line between two points? (AI)
  A.clearLine = (x0, z0, x1, z1, y) => {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 1.5);
    for (let k = 1; k <= n; k++) {
      const t = k / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      if (!A.inside(x, z, 3) || A.wallAt(x, z, y)) return false;
      y = A.surface(x, z, y + 0.9);
    }
    return true;
  };
  A.routes = def.routes;
  return A;
}

const NOCTL = { throttle: false, brake: false, steer: 0, drift: false, turbo: false };

/* ---------- car physics: identical on the server and in the browser ---------- */
// mechanical race: damage lands on a zone (0 front/engine, 1 rear/drive, 2 left, 3 right), each 0..1;
// the car drives worse but always keeps moving (top speed never under 62 %), and the pit (the line) mends it
const ZONE_NAMES = ['Moteur', 'Transmission', 'Flanc gauche', 'Flanc droit'];
function mechK(zd) {
  if (!zd) return null;
  return [Math.max(0.62, 1 - 0.3 * zd[0] - 0.08 * (zd[2] + zd[3])),   // top speed: the engine, and the drag of a wrecked body
          1 - 0.42 * zd[1],                                          // acceleration: the drive train
          (zd[2] - zd[3]) * 0.16,                                    // pull towards the damaged side (rad/s at speed)
          1 - 0.16 * Math.max(zd[2], zd[3])];                         // grip: bent suspension
}
// curvature (1/radius) of the main road at each sample, from the turn of the tangent over ±5 samples
function trackCurvature(T) {
  const n = T.PX.length, K = new Float32Array(n), ds = T.SEG || 1.5;
  for (let i = 0; i < n; i++) K[i] = Math.abs(wrapA(T.tangAng((i + 5) % n) - T.tangAng((i - 5 + n) % n))) / (10 * ds);
  return K;
}
function carPhysics(T, c, ctl, dt, onWall) {
  if (!c.alive) {
    const f = Math.exp(-1.6 * dt); c.vx *= f; c.vz *= f; c.vF *= f; c.vL *= f;
    c.px = c.x; c.pz = c.z; c.x += c.vx * dt; c.z += c.vz * dt; T.collide(c, onWall, dt); return;
  }
  if (c.stunT > 0) ctl = { throttle: false, brake: false, steer: ctl.steer, drift: false, turbo: false, jump: false };   // EMP: engine cut
  const inward = Math.abs(ctl.steer) > Math.abs(c.steerSm) && ctl.steer * c.steerSm >= 0;
  c.steerSm += (ctl.steer - c.steerSm) * Math.min(1, dt * (inward ? 6.5 : 12));
  const air = !!c.air;
  let vF = c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h);
  const auth = Math.min(1, Math.abs(vF) / 6) * (vF < -0.5 ? -1 : 1);
  const hi = 1 - 0.26 * Math.min(1, Math.abs(vF) / 46);
  const MK = c.zd ? mechK(c.zd) : null;
  let yaw = c.steerSm * 2.3 * (c.steerK || 1) * auth * hi * (ctl.drift ? 1.45 : 1) * (air ? 0.3 : 1);
  if (!air) {
    // the tyres can only turn the car so hard: at speed the nose follows no tighter than v² / (grip · A_LAT)
    // (a drift swings the tail round past that: the car slides wide, see the grip below)
    const offG = c.off ? 1 - 0.45 * c.off : 1;
    const aLat = C.A_LAT * (c.gripK || 1) * (MK ? MK[3] : 1) * offG * (c.oil > 0 ? 0.5 : 1) * (ctl.drift ? 1.6 : 1);
    const cap = aLat / Math.max(6, Math.abs(vF));
    if (Math.abs(yaw) > cap) yaw = Math.sign(yaw) * cap;
  }
  c.h += yaw * dt;
  if (MK && !air) c.h += MK[2] * Math.min(1, Math.abs(vF) / 20) * Math.sign(vF) * dt;
  if (c.oil > 0) { c.oil -= dt; c.h += c.oilSpin * dt; }
  c.h = wrapA(c.h);
  const fx = Math.sin(c.h), fz = Math.cos(c.h), sx = Math.cos(c.h), sz = -Math.sin(c.h);
  vF = c.vx * fx + c.vz * fz;
  let vL = c.vx * sx + c.vz * sz;
  const turbo = !air && ctl.turbo && c.nitro > 0.02 && vF > 2 && ctl.throttle;
  const strip = c.stripT > 0 && !air; if (c.stripT > 0) c.stripT -= dt;   // a boost strip that fired: a short push, no turbo spent
  if (turbo) c.nitro = Math.max(0, c.nitro - dt * 0.34 * (c.turboK || 1) / (c.tDur || 1));   // Endurance: the gauge empties slower
  else c.nitro = Math.min(1, c.nitro + dt * (c.slideOn ? 0.06 : 0.022) * (c.nitroK || 1) * (c.tCharge || 1));   // Recharge (a real drift, not a car that just slides)   // (a real drift, not a car that just slides)
  const offK = !air && c.off ? c.off : 0;   // semi-open circuit: on the grass, gravel or sand
  const maxF = (C.BASE_MAX * (c.spd || 1) * (c.draft ? 1 + 0.05 * ((c.tr && c.tr.draft) || 1) : 1) + (turbo ? 14 * (c.tPush || 1) : 0) + (strip ? STRIP_PUSH : 0)) * c.speedMul * (1 - 0.48 * offK) * (MK ? MK[0] : 1);
  // (top speed counts the sideways part too: a car that slides does not go faster than its engine)
  // the pull fades as the car nears its top speed (more at low speed, less near the top): relaunching out of a
  // slow corner takes long enough for the acceleration stat to tell
  const vRel = Math.min(1, Math.hypot(vF, vL) / Math.max(1, maxF)), pull = C.ACC_FADE ? Math.max(0.2, 1 + C.ACC_FADE * (0.4 - vRel * vRel)) : 1;
  if (!air && ctl.throttle && Math.hypot(vF, vL) < maxF) vF += (turbo ? 26 + 14 * (c.tPush || 1) : strip ? 40 : 26) * (c.accK || 1) * pull * (MK ? MK[1] : 1) * dt;
  if (!air && ctl.brake) { if (vF > 0.5) vF -= 45 * dt; else vF = Math.max(-10, vF - 16 * dt); }
  if (!air && !ctl.throttle && !ctl.brake) vF -= vF * 0.55 * dt;
  vF -= vF * (0.06 + 0.5 * offK) * dt;
  { const sp = Math.hypot(vF, vL); if (sp > maxF && vF > 0) { const k = 1 - Math.min(0.5, (sp - maxF) * 2.2 * dt / sp); vF *= k; vL *= k; } }
  let grip = ctl.drift ? 2.2 : 9 * (c.gripK || 1) * (MK ? MK[3] : 1);
  if (ctl.drift) vF -= vF * 0.2 * dt;
  if (offK) grip *= 1 - 0.45 * offK;
  if (c.oil > 0) grip = 0.45;
  if (air) grip = 0.3;
  else if (T.gradAt) vF -= SLOPE_G * T.gradAt(c) * dt;   // slower up the hill, faster down
  // the tyres turn the sideways speed into the car's heading rather than wiping it out (a tyre
  // scrubs off a part): more grip, less speed lost in a bend (a slide keeps it sideways, and wide)
  const vL0 = vL; vL *= Math.exp(-grip * dt);
  if (!air) vF = (vF < 0 ? -1 : 1) * Math.sqrt(vF * vF + (vL0 * vL0 - vL * vL) * 0.65);
  c.vx = fx * vF + sx * vL; c.vz = fz * vF + sz * vL;
  c.px = c.x; c.pz = c.z;
  c.x += c.vx * dt; c.z += c.vz * dt;
  if (ctl.jump && !air && T.jump) { c.vy = 10; c.y = (c.y || 0) + 0.05; c.air = true; }
  c.vF = vF; c.vL = vL; c.turboOn = turbo || strip;
  c.drifting = Math.abs(vL) > 3.5 && Math.abs(vF) > 9;
  c.slideOn = c.drifting && !!ctl.drift;
  T.collide(c, onWall, dt);
}
// relief: the car follows the road, and leaves it where the road drops away faster than gravity pulls
// (over a hump, off the shortcut's ramp); it lands later, hard if it falls far
function trackVertical(T, c, onWall, dt) {
  if (!(dt > 0)) return;
  const g = T.groundAt(c.x, c.z, c.idx), y = c.y || 0, vy = c.vy || 0;
  const gv = c.gLast !== undefined ? clamp((g - c.gLast) / dt, -30, 30) : 0; c.gLast = g;
  if (!c.air) {
    const pred = y + vy * dt - 0.5 * GRAV_T * dt * dt;
    if (g < pred - 0.04 && vy > gv + 0.2) { c.air = true; c.vy = vy - GRAV_T * dt; c.y = pred; }
    // following the road: climb no faster than the car's speed up a steep slope, so a glitch in the ground can't launch it
    else { c.vy = clamp((g - y) / dt, -30, Math.min(30, Math.hypot(c.vx || 0, c.vz || 0) * 0.7 + 2)); c.y = g; }
    return;
  }
  c.vy = vy - GRAV_T * dt; c.y = y + c.vy * dt;
  if (c.y <= g) {
    const impact = gv - c.vy;
    c.y = g; c.vy = Math.min(gv, Math.hypot(c.vx || 0, c.vz || 0) * 0.7 + 2); c.air = false;
    if (onWall && impact > 14) onWall(c, impact - 8, c.x, c.z);
  }
}
// near a shortcut: the car (a circle) against the wall segments that are drawn there, and the pillars
// how close the car's centre gets to a wall's inner face (the body is about 1.2–1.5 m wide each side of it)
const WALL_REACH = 1.6, SEG_R = WALL_REACH;
function collideSegs(T, sc, c, onWall) {
  const i = T.nearest(c.x, c.z, c.idx);
  const h = T.inCut(c.x, c.z, 0);
  const onLane = h && h.o <= 0 && Math.abs(T.lateral(c.x, c.z, i)) > C.HALF_W;
  c.idx = onLane ? h.sc.mapIdx(h.j) : i; c.dirt = !!onLane;
  if (h && h.o < 2) hitPosts(h.sc, h.j, c, onWall);
  for (let pass = 0; pass < 2; pass++) for (const [ax, az, bx, bz] of sc.segs) {
    const ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez || 1;
    const t = clamp(((c.x - ax) * ex + (c.z - az) * ez) / L2, 0, 1), px = ax + ex * t, pz = az + ez * t;
    let dx = c.x - px, dz = c.z - pz; const d = Math.hypot(dx, dz);
    if (d >= SEG_R || d < 1e-6) continue;
    dx /= d; dz /= d;
    c.x = px + dx * SEG_R; c.z = pz + dz * SEG_R;
    const vn = -(c.vx * dx + c.vz * dz);
    if (vn > 0) {
      c.vx += dx * vn * 1.4; c.vz += dz * vn * 1.4; c.vx *= 0.985; c.vz *= 0.985;
      if (onWall && pass === 0) onWall(c, vn, px, pz);
    }
  }
}
function collideWalls(T, c, onWall) {
  const box = T.cutBox && T.cutBox(c.x, c.z);
  if (box) { collideSegs(T, box, c, onWall); return; }
  const i = T.nearest(c.x, c.z, c.idx); c.idx = i;
  const d = T.lateral(c.x, c.z, i), lim = C.HALF_W + 0.4 - WALL_REACH;
  c.dirt = false;
  for (const p of T.drums) { let k = Math.abs(p.i - i); if (k > T.N / 2) k = T.N - k; if (k < 12 && Math.abs((c.y || 0) - p.y) < 2.5) pushOff(p, c, onWall, 0.85); }
  if (Math.abs(d) <= lim) return;
  let s = Math.sign(d), pen = Math.abs(d) - lim, NX = T.NX[i], NZ = T.NZ[i];
  // off the main road: maybe on a shortcut (then its own walls hold the car)
  const h = T.cuts && T.cuts.length ? T.inCut(c.x, c.z, WALL_REACH - 0.4) : null;
  if (h && h.o < pen) {
    c.idx = h.sc.mapIdx(h.j); c.dirt = true;   // (dirt: on a shortcut)
    hitPosts(h.sc, h.j, c, onWall);
    if (h.o <= 0) return;
    s = Math.sign(h.l); pen = h.o; NX = h.sc.NX[h.j]; NZ = h.sc.NZ[h.j];
  }
  c.x -= NX * s * pen; c.z -= NZ * s * pen;
  const vn = (c.vx * NX + c.vz * NZ) * s;
  if (vn > 0) {
    c.vx -= NX * s * vn * 1.4; c.vz -= NZ * s * vn * 1.4;
    c.vx *= 0.985; c.vz *= 0.985;
    if (onWall) onWall(c, vn, c.x + NX * s * C.CAR_R, c.z + NZ * s * C.CAR_R);
  }
}
// Semi-open circuit: nothing holds the car on the road. c.off (0..1) says how far onto the verge it
// is (the physics slow it down there); c.hazard is set over water or a ravine. Far from every road
// the ground rises into banks too steep to climb: there the car is pushed back like off a wall.
const OPEN_VERGE = 3;
function collideOpen(T, c, onWall) {
  const i = T.nearest(c.x, c.z, c.idx, c.y), d = T.lateral(c.x, c.z, i);
  let idx = i, out = Math.abs(d) - C.HALF_W, NX = T.NX[i], NZ = T.NZ[i], s = Math.sign(d);
  c.dirt = false;
  for (const p of T.drums) { let k = Math.abs(p.i - i); if (k > T.N / 2) k = T.N - k; if (k < 12 && Math.abs((c.y || 0) - p.y) < 2.5) pushOff(p, c, onWall, 0.85); }
  // pillars: wherever the car is (a lane can run alongside the main road, where the road is nearer)
  for (const sc of T.cuts) if (sc.posts && sc.posts.length) { const j = sc.nearest(c.x, c.z); if (j >= 0) hitPosts(sc, j, c, onWall); }
  if (out > 0 && T.cuts.length) {
    const h = T.inCut(c.x, c.z, 0);
    if (h && h.o < out) {
      out = h.o; if (h.o < 1) { idx = h.sc.mapIdx(h.j); c.dirt = true; }
      NX = h.sc.NX[h.j]; NZ = h.sc.NZ[h.j]; s = Math.sign(h.l);
    }
  }
  c.idx = idx;
  c.off = clamp(out / OPEN_VERGE, 0, 1);
  c.hazard = T.hazards.length && out > 0 ? T.hazardAt(c.x, c.z) : null;
  if (out > T.bound) {
    const pen = out - T.bound;
    c.x -= NX * s * pen; c.z -= NZ * s * pen;
    const vn = (c.vx * NX + c.vz * NZ) * s;
    if (vn > 0) { c.vx -= NX * s * vn * 1.3; c.vz -= NZ * s * vn * 1.3; c.vx *= 0.97; c.vz *= 0.97; if (onWall) onWall(c, vn, c.x, c.z); }
  }
}
// concrete pillars on a shortcut: round obstacles, a hit is like hitting a wall
function hitPosts(sc, j, c, onWall) {
  for (const p of sc.posts) if (Math.abs(j - p.j) <= 8) pushOff(p, c, onWall, 0.9);
}
function pushOff(p, c, onWall, keep) {
  const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz), lim = p.r + C.CAR_R;
  if (d >= lim || d < 1e-6) return;
  const nx = dx / d, nz = dz / d;
  c.x += nx * (lim - d); c.z += nz * (lim - d);
  const vn = -(c.vx * nx + c.vz * nz);
  if (vn > 0) {
    c.vx += nx * vn * 1.4; c.vz += nz * vn * 1.4; c.vx *= keep; c.vz *= keep;
    if (onWall) onWall(c, vn, p.x + nx * p.r, p.z + nz * p.r);
  }
}
// Cars collide as capsules: a segment along the car's length with a rounded edge,
// close to the real 2.3 × 4.3 body (a single circle let cars overlap nose to tail).
const CAP_HALF = 1.05, CAP_R = 1.2;
function carContact(a, b) {
  const rx = a.x - b.x, rz = a.z - b.z;
  if (rx * rx + rz * rz > 26) return null;
  const d1x = Math.sin(a.h), d1z = Math.cos(a.h), d2x = Math.sin(b.h), d2z = Math.cos(b.h);
  const bd = d1x * d2x + d1z * d2z, c = d1x * rx + d1z * rz, f = d2x * rx + d2z * rz;
  const den = 1 - bd * bd;
  let s = den > 1e-6 ? clamp((bd * f - c) / den, -CAP_HALF, CAP_HALF) : 0;
  const t = clamp(f + bd * s, -CAP_HALF, CAP_HALF);
  s = clamp(bd * t - c, -CAP_HALF, CAP_HALF);
  let qx = rx + s * d1x - t * d2x, qz = rz + s * d1z - t * d2z;
  let d = Math.hypot(qx, qz);
  if (d >= CAP_R * 2) return null;
  if (d < 1e-4) { qx = rx || 1e-3; qz = rz; d = Math.hypot(qx, qz); }
  // normal points from a towards b
  return { nx: -qx / d, nz: -qz / d, pen: CAP_R * 2 - d, x: b.x + t * d2x + qx / 2, z: b.z + t * d2z + qz / 2 };
}
// mean distance between two samples of the main road (metres)
function sampleLen(T) { if (!T.ds) { let L = 0; for (let i = 0; i < T.N; i++) { const j = (i + 1) % T.N; L += Math.hypot(T.PX[j] - T.PX[i], T.PZ[j] - T.PZ[i]); } T.ds = L / T.N; } return T.ds; }
function updateProgress(T, c) {
  const N = T.N;
  let d = c.idx - c.prevIdx;
  if (d < -N / 2) d += N; else if (d > N / 2) d -= N;
  // off the road a jump of the nearest sample is a cut across the grass: it does not count
  // (the distance skipped is remembered, so the driver can be told)
  if (T.open && c.off > 0.5) { const k = clamp(d, -2, 2); if (d > k) c.cutLost = (c.cutLost || 0) + d - k; d = k; }
  c.progress += d; c.prevIdx = c.idx;
}


function createRace(T, opts) {
  const N = T.N, HALF_W = C.HALF_W, CAR_R = C.CAR_R;
  const D0 = DIFFS[opts.diff] || DIFFS.detenu; let D = D0;   // (a test bench can give one AI another level: aiLoadouts[i].diff)
  const ARENA_MODE = T.kind === 'arena', ARM = ARENA_MODE ? C.ARENA_ARM : C.ARM_DELAY, BALL = !!T.ball;
  const HILL = ARENA_MODE && !BALL && opts.rules === 'hill', SURV = ARENA_MODE && !BALL && opts.rules === 'surv';
  // free-for-all arena: a bounty on the leader's head, worth a second kill to whoever takes it
  // training: the player cannot be hurt and never runs out of ammo; the other cars are unarmed targets
  const TRAIN = ARENA_MODE && !BALL && opts.rules === 'train';
  const BOUNTY = ARENA_MODE && !BALL && !HILL && !SURV && !TRAIN;
  const MECH = !ARENA_MODE && opts.rules === 'mech';
  const ELIM = !ARENA_MODE && !!opts.elim, EVENTS = !ARENA_MODE && !!opts.events;
  const R = {
    mode: HILL ? 'hill' : SURV ? 'surv' : ARENA_MODE ? T.mode : 'race', over: false, warned: 0, vent: 0,
    elim: ELIM, events: EVENTS, zone: null, wave: 0, lives: C.SURV_LIVES, waveT: 3, elimNext: C.ARM_DELAY + C.ELIM_T, elimN: 0, rx: null, rxNext: C.ARM_DELAY + 20 + Math.random() * 20, rxLast: '',
    timeLimit: opts.rules === 'train' ? 3600 : TIMES.includes(+opts.time) ? +opts.time : BALL ? C.BALL_TIME : C.ARENA_TIME,
    ball: BALL ? { x: 0, y: C.BALL_R, z: 0, vx: 0, vy: 0, vz: 0, last: null } : null, score: [0, 0], goalT: 0, ot: false,
    barrels: ARENA_MODE ? T.barrels.map(b => ({ x: b[0], z: b[1], y: b[2] || 0, hp: 20, alive: true, t: 0, by: null })) : [],
    cars: [], bullets: [], rockets: [], proj: [], mines: [], slicks: [], puffs: [], events: [],
    tick: 0, time: 0, raceTime: 0, phase: 'countdown', cdT: 3.6, cdShown: 0, nextId: 1,
    pads: T.pads.map(p => Object.assign({}, p, { active: true, t: 0 }))
  };
  const ev = e => R.events.push(e);
  const humanCars = () => R.cars.filter(c => c.human);

  // ---------- grid ----------
  const humans = (opts.humans || []).slice(0, C.MAX_CARS);
  const slots = [0, 1, 2, 3, 4, 5];
  for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]]; }
  const hl = humans.map(h => cleanLoadout(h.loadout));
  const usedColors = new Set(hl.map(l => l.color));
  const freeColors = PALETTE.filter(c => !usedColors.has(c)).concat(PALETTE);
  const pick = o => { const k = Object.keys(o); return k[Math.floor(Math.random() * k.length)]; };
  let aiN = 0; const styleOff = Math.floor(Math.random() * 4);
  // opts.ai: how many AI cars may fill the grid (0 = humans only)
  const total = SURV ? C.MAX_CARS : Math.max(1, Math.min(C.MAX_CARS, humans.length + (opts.ai === undefined ? C.MAX_CARS : opts.ai)));
  const teams = ballTeams(humans.map(h => h.team), total - humans.length), tkN = [0, 0];
  for (let k = 0; k < total; k++) {
    const h = humans[k];
    const L = h ? hl[k] : opts.aiLoadouts ? cleanLoadout(Object.assign({ color: freeColors[aiN] }, opts.aiLoadouts[aiN % opts.aiLoadouts.length])) : { car: pick(CARS), gun: pick(GUNS), rocket: pick(ROCKETS), item: pick(ITEMS), color: freeColors[aiN] };
    if (BALL) L.gun = BALL_GUN;   // ball mode: same main gun for everyone, only the secondary and the item are chosen
    if (MECH && !h && !opts.aiLoadouts) L.mech = mechPreset(L.car, pick(MECH_PRESETS));   // each AI picks a ready-made set-up
    const cd = carStats(L, MECH);
    const car = {
      id: k, slot: slots[k], human: !!h, pid: h ? h.id : null,
      name: h ? h.name : AI_NAMES[aiN], color: L.color, loadout: L,
      gun: carGun(L), rkt: ROCKETS[L.rocket], ammoB: (CARS[L.car].wmod || {}).ammo || 0, sdmg: (CARS[L.car].wmod || {}).sdmg || 1, item: L.item, maxArmor: cd.armor, spd: cd.spd, steerK: cd.steer, accK: cd.acc, gripK: cd.grip, mass: cd.mass, ramK: CARS[L.car].ramK, ramHit: CARS[L.car].ramHit,
      team: BALL ? (h ? teams.humans[k] : teams.ai[aiN]) : -1, tk: 0, nitroK: BALL ? 3 : 1, rkT: 0, tr: CAR_TRAITS[L.car] || {}, tCharge: CARS[L.car].tCharge, tDur: CARS[L.car].tDur, tPush: CARS[L.car].tPush,
      ai: { lane: 0, laneTarget: 0, laneT: 0, seed: Math.random() * 100, blind: 0, target: null, retarget: 0, stuck: 0, reverse: 0, padLock: 0, trigger: 0, style: h ? null : AI_STYLE_LIST[(aiN + styleOff) % AI_STYLE_LIST.length], mem: {}, vis: {}, gaze: 0, glance: 0, glanceCd: 2, glanceAt: null, hitBy: null, lapse: 0, slipT: 8 + Math.random() * 8 }
    };
    if (!h) aiN++;
    if (BALL) { car.color = TEAM_COLORS[car.team]; car.tk = tkN[car.team]++; }
    car.side = SURV ? (h ? 0 : 1) : -1; car.baseArmor = car.maxArmor; car.baseGrip = car.gripK;
    if (MECH) {
      const M = cleanMech(L.car, L.mech), part = M.part ? MECH_PARTS[L.car] : null, bay = MECH_BAYS[M.bay];
      car.zd = [0, 0, 0, 0]; car.zprot = mechProt(L.car, M); car.turboK = cd.turbo; car.hitK = part && part.hit || 1;
      car.ammoB += bay.ammo || 0; car.rearB = bay.item || 0;
    }
    if (!h && opts.aiLoadouts && DIFFS[opts.aiLoadouts[(aiN - 1) % opts.aiLoadouts.length].diff]) car.aiD = DIFFS[opts.aiLoadouts[(aiN - 1) % opts.aiLoadouts.length].diff];
    placeCar(car);
    R.cars.push(car);
  }
  // survival: the enemies wait in reserve (out of sight, under the floor) until their wave
  if (SURV) for (const c of R.cars) if (c.side === 1) Object.assign(c, { alive: false, res: true, respawnT: 9999, y: -60, wreckT: 0 });

  // kick-off spot: three per team; a 4th or 5th car on one side lines up 12 m further back
  function kickSpot(c) { const k = T.kick[c.team][c.tk % 3], back = Math.floor(c.tk / 3) * 12 * (c.team ? 1 : -1); return [k[0] + back, k[1]]; }
  function placeCar(c) {
    if (ARENA_MODE) {
      const sp = BALL ? kickSpot(c) : T.spawns[c.slot], h = BALL ? (c.team ? -PI / 2 : PI / 2) : Math.atan2(-sp[0], -sp[1]);
      Object.assign(c, {
        idx: 0, prevIdx: 0, x: sp[0], z: sp[1], h, vx: 0, vz: 0, vF: 0, vL: 0, steerSm: 0, armor: c.maxArmor, alive: true, y: 0, vy: 0, air: false, shield: 0, shieldT: 0, finished: false, finishTime: 0,
        progress: 0, nitro: 1, turboOn: false, rockets: Math.max(1, ammoStart(c.rkt) + c.ammoB), rear: c.item, rearN: REAR_N[c.item] + (c.rearB || 0), heat: 0, overheat: 0, lastShot: 9,
        fireCd: 0, rocketCd: 0, kills: 0, sui: 0, assists: 0, dmgOut: 0, hurt: {}, lastHitBy: null, turretYaw: h, aimYaw: h, turretPitch: 0, aimPitch: 0, oil: 0, oilSpin: 0,
        smokeT: 0, smokeEmit: 0, wreckT: 0, drifting: false, speedMul: 1, respawnT: 0, invuln: 0, deaths: 0, lap: 0, stunT: 0, burnT: 0, burnBy: null, blindT: 0, teth: null, beamL: 0, beamT: 0
      });
      c.ai.wx = 0; c.ai.wz = 0; c.ai.wt = 0;
      return;
    }
    const slot = c.slot, row = Math.floor(slot / 2), lane = slot % 2 ? -4.5 : 4.5;
    const i = (N - 12 - row * 9 - (slot % 2) * 3 + N) % N;
    Object.assign(c, {
      idx: i, prevIdx: i, x: T.PX[i] + T.NX[i] * lane, z: T.PZ[i] + T.NZ[i] * lane, h: T.tangAng(i),
      vx: 0, vz: 0, vF: 0, vL: 0, steerSm: 0, armor: c.maxArmor, alive: true, y: T.H ? T.H[i] : 0, vy: 0, air: false, gLast: undefined, shield: 0, shieldT: 0, finished: false, finishTime: 0,
      progress: i - N, nitro: 1, turboOn: false, rockets: Math.max(1, ammoStart(c.rkt) + c.ammoB), rear: c.item, rearN: REAR_N[c.item] + (c.rearB || 0), heat: 0, overheat: 0, lastShot: 9,
      fireCd: 0, rocketCd: 0, kills: 0, sui: 0, assists: 0, dmgOut: 0, hurt: {}, lastHitBy: null, turretYaw: T.tangAng(i), aimYaw: T.tangAng(i), turretPitch: 0, aimPitch: 0, oil: 0, oilSpin: 0,
      smokeT: 0, smokeEmit: 0, wreckT: 0, drifting: false, speedMul: 1, respawnT: 0, invuln: 0, deaths: 0, lap: 0, stunT: 0, burnT: 0, burnBy: null, blindT: 0, teth: null, beamL: 0, beamT: 0
    });
    c.ai.lane = lane; c.ai.laneTarget = lane; c.ai.laneT = rnd(1, 3);
  }

  // ---------- weapons ----------
  function muzzle(c) {
    const fx = Math.sin(c.h), fz = Math.cos(c.h), cp = Math.cos(c.turretPitch);
    const dx = Math.sin(c.turretYaw) * cp, dy = Math.sin(c.turretPitch), dz = Math.cos(c.turretYaw) * cp;
    return { x: c.x - fx * 0.45 + dx * 1.7, y: (c.y || 0) + C.GUN_Y + dy * 1.7, z: c.z - fz * 0.45 + dz * 1.7 };
  }
  // lag compensation: the server keeps the last positions of every car (and the ball), so a
  // player's bullets are checked against where the targets were on that player's screen.
  // Balanced so neither side is favoured too much:
  //  - at most 150 ms back: that covers a LAN on cable or decent Wi-Fi; beyond it the shooter has to lead
  //    a little (a bad connection is never an advantage);
  //  - the further the target really was from where the shooter saw it, the less the hit counts: full
  //    damage up to 1.5 m, then down to half at 5 m. The shooter still sees the hit, and the target
  //    loses less armour to a bullet it could argue went behind it.
  const HIST = 32, MAX_REW = opts.rewMax ?? 9, REW_FULL = 1.5, REW_HALF = 5;   // (rewMax option only for tests)
  const hist = new Array(HIST);
  function record() {
    hist[R.tick % HIST] = { tk: R.tick, c: R.cars.map(c => [c.x, c.y || 0, c.z]), b: R.ball ? [R.ball.x, R.ball.y, R.ball.z] : null };
  }
  function histAt(tk) { const h = hist[((tk % HIST) + HIST) % HIST]; return h && h.tk === tk ? h : null; }
  // positions at a fractional tick in the past: [carPositions, ballPosition], or null if not kept
  function pastAt(t) {
    const t0 = Math.floor(t), f = t - t0, A = histAt(t0);
    if (!A) return null;
    const B = t0 + 1 >= R.tick ? null : histAt(t0 + 1);
    const cur = i => { const c = R.cars[i]; return [c.x, c.y || 0, c.z]; };
    const lerp = (a, b) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    const cars = A.c.map((a, i) => lerp(a, B ? B.c[i] : cur(i)));
    const ball = A.b ? lerp(A.b, B ? B.b : [R.ball.x, R.ball.y, R.ball.z]) : null;
    return [cars, ball];
  }
  // the car a ray from the muzzle meets first (targets as the shooter saw them), and where
  function rayHit(c, mz, dx, dy, dz, len, rew) {
    const past = rew > 0.01 ? pastAt(R.tick - rew) : null;
    let best = null, bt = len, bgap = 0;
    for (let j = 0; j < R.cars.length; j++) {
      const o = R.cars[j];
      if (o === c || !o.alive) continue;
      let ox = o.x, oy = o.y || 0, oz = o.z, gap = 0;
      if (past) { const p = past[0][j], d = Math.hypot(p[0] - ox, p[2] - oz); if (d < 12) { ox = p[0]; oy = p[1]; oz = p[2]; gap = d; } }
      const t = (ox - mz.x) * dx + (oy + 1.1 - mz.y) * dy + (oz - mz.z) * dz;
      if (t < 0 || t > bt) continue;
      const qx = mz.x + dx * t - ox, qz = mz.z + dz * t - oz, ry = mz.y + dy * t - oy;
      if (qx * qx + qz * qz < 2.7 && ry > 0 && ry < 2.6) { best = o; bt = t; bgap = gap; }
    }
    // walls and cover stop the ray
    let hint = c.idx;
    for (let t = 1.5; t < bt; t += 1.5) { const q = { x: mz.x + dx * t, z: mz.z + dz * t, idx: hint }, y = mz.y + dy * t; if (y < 0.05 || T.blocked(q, y)) return { car: null, t, gap: 0 }; hint = q.idx; }
    return { car: best, t: bt, gap: bgap };
  }
  const rewK = gap => clamp(1 - 0.5 * (gap - REW_FULL) / (REW_HALF - REW_FULL), 0.5, 1);
  function fireGun(c, dmgMul, rew) {
    const g = c.gun;
    if (c.overheat > 0 || c.fireCd > 0 || c.stunT > 0) return;
    c.fireCd = 1 / g.rate; c.lastShot = 0;
    if (!BALL) c.heat += g.heat;   // ball mode: unlimited, same fire rate
    if (c.heat >= 1) { c.heat = 1; c.overheat = C.OVERHEAT; ev({ e: 'heat', c: c.id }); }
    const mz = muzzle(c), sp = c.human ? g.spread : g.spread * 1.6 + 0.02;
    if (g.kind === 'beam') {
      const yaw = c.turretYaw + (c.human ? 0 : rnd(-0.03, 0.03)), cp = Math.cos(c.turretPitch);
      const dx = Math.sin(yaw) * cp, dy = Math.sin(c.turretPitch), dz = Math.cos(yaw) * cp;
      const h = rayHit(c, mz, dx, dy, dz, g.range, rew || 0);
      c.beamL = h.t; c.beamT = 0.12;
      if (h.car) { R.dk = 'prim'; damage(h.car, g.dmg * dmgMul * rewK(h.gap), c); if (Math.random() < 0.35) ev({ e: 'sp', x: r2(h.car.x), y: r2((h.car.y || 0) + 1.2), z: r2(h.car.z), n: 2, s: 4, lz: 1 }); }
      if (BALL) { const B = R.ball, t = (B.x - mz.x) * dx + (B.y - mz.y) * dy + (B.z - mz.z) * dz; if (t > 0 && t < h.t && (mz.x + dx * t - B.x) ** 2 + (mz.y + dy * t - B.y) ** 2 + (mz.z + dz * t - B.z) ** 2 < C.BALL_R ** 2) { B.vx += dx * 1.6; B.vz += dz * 1.6; B.last = c; c.beamL = t; } }
      return;
    }
    if (g.kind === 'grenade') {
      // lobbed: the turret pitch sets the range (about 20 to 60 m)
      const yaw = c.turretYaw + rnd(-sp, sp), th = grenTheta(c.turretPitch), cp = Math.cos(th);
      R.proj.push({ id: R.nextId++, type: 'gren', idx: c.idx, x: mz.x, y: mz.y, z: mz.z, vx: Math.sin(yaw) * cp * g.speed + c.vx * 0.5, vy: Math.sin(th) * g.speed, vz: Math.cos(yaw) * cp * g.speed + c.vz * 0.5, life: g.life, owner: c, dmg: g.dmg * dmgMul, radius: g.radius, age: 0 });
      ev({ e: 'gl', c: c.id, x: r2(mz.x), y: r2(mz.y), z: r2(mz.z) });
      return;
    }
    for (let k = 0; k < g.pellets; k++) {
      const yaw = c.turretYaw + rnd(-sp, sp), pitch = c.turretPitch + rnd(-sp, sp) * 0.5, cp = Math.cos(pitch);
      const vx = Math.sin(yaw) * cp * g.speed + c.vx, vy = Math.sin(pitch) * g.speed, vz = Math.cos(yaw) * cp * g.speed + c.vz;
      const id = R.nextId++;
      R.bullets.push({ id, x: mz.x, y: mz.y, z: mz.z, vx, vy, vz, life: g.life, owner: c, dmg: g.dmg * dmgMul, idx: c.idx, rew: rew || 0, fire: g.kind === 'flame' ? g : null });
      ev({ e: 'mg', id, c: c.id, g: c.loadout.gun, k, x: r2(mz.x), y: r2(mz.y), z: r2(mz.z), vx: r2(vx), vy: r2(vy), vz: r2(vz), l: g.life });
    }
  }
  // lockId: the car a guided rocket should chase (ignored if it is not a valid target)
  function fireRocket(c, lockId) {
    if (c.stunT > 0) return;
    if (c.rockets <= 0 || c.rocketCd > 0) { if (c.rockets <= 0) ev({ e: 'empty', c: c.id, w: 'rocket' }); return; }
    const k = c.rkt;
    if (!BALL) c.rockets--;
    c.rocketCd = k.cd || 0.6;
    const fx = Math.sin(c.h), fz = Math.cos(c.h), sx = Math.cos(c.h), sz = -Math.sin(c.h);
    if (k.kind === 'wave') { shockwave(c, k); return; }
    if (k.kind) {
      // aimed with the turret, like the gun
      const yaw = c.turretYaw, sp = k.speed, mz = muzzle(c);
      R.proj.push({ id: R.nextId++, type: k.kind, idx: c.idx, hov: mz.y - (c.y || 0), x: mz.x, y: mz.y, z: mz.z, vx: Math.sin(yaw) * sp + c.vx * 0.6, vy: k.kind === 'sticky' ? 2 : 0, vz: Math.cos(yaw) * sp + c.vz * 0.6,
        life: k.kind === 'harpoon' ? k.range / k.speed : k.kind === 'vortex' ? 1.0 : 1.2, owner: c, k, age: 0, on: null });
      ev({ e: 'sec', c: c.id, k: c.loadout.rocket, x: r2(mz.x), y: r2(mz.y), z: r2(mz.z) });
      return;
    }
    const spd = k.speed + Math.max(0, c.vF);
    const launch = (yawOff, side, mini, target) => {
      const h = c.h + yawOff, hx = Math.sin(h), hz = Math.cos(h);
      R.rockets.push({ id: R.nextId++, x: c.x + fx * 2.4 + sx * side, y: (c.y || 0) + 1.5, z: c.z + fz * 2.4 + sz * side, h, vx: hx * spd, vz: hz * spd,
        life: target ? 3.2 : 2.2, owner: c, idx: c.idx, dmg: k.dmg * c.sdmg, radius: k.radius, mini, target, turn: k.turn || 0 });
    };
    if (k === ROCKETS.salvo) for (let n = 0; n < k.count; n++) launch((n / (k.count - 1) - 0.5) * 2 * k.spread, (n % 2 ? 1 : -1) * 0.82, true, null);
    else {
      let t = null;
      if (k === ROCKETS.homing && typeof lockId === 'number') {
        const o = R.cars[lockId];
        if (o && o !== c && o.alive && Math.hypot(o.x - c.x, o.z - c.z) < k.range * 1.2 && Math.abs(wrapA(Math.atan2(o.x - c.x, o.z - c.z) - c.h)) < 1.3) t = o;
      }
      launch(0, (c.rockets % 2 ? 1 : -1) * 0.82, false, t);
      if (t) ev({ e: 'locked', c: c.id, t: t.id });
    }
    ev({ e: 'rocket', c: c.id, x: r2(c.x), y: r2(c.y || 0), z: r2(c.z) });
  }
  // shock wave: pushes cars and grenades away, sends rockets back to whoever fired them
  function shockwave(c, k) {
    const Y = c.y || 0;
    for (const o of R.cars) {
      if (o === c || !o.alive) continue;
      const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz);
      if (d > k.radius || Math.abs((o.y || 0) - Y) > 4) continue;
      const f = 1 - d / k.radius, imp = k.push * (0.35 + 0.65 * f) / (o.mass || 1);
      o.vx += dx / (d || 1) * imp; o.vz += dz / (d || 1) * imp;
      if (o.teth && o.teth.a === o) o.teth = null;
      R.dk = 'sec'; damage(o, k.dmg * (0.5 + 0.5 * f), c);
    }
    for (const r of R.rockets) {
      if (r.owner === c || Math.hypot(r.x - c.x, r.z - c.z) > k.radius) continue;
      const back = r.owner; r.owner = c; r.h = wrapA(r.h + PI); r.vx = -r.vx; r.vz = -r.vz; r.life = Math.max(r.life, 1.6);
      if (back && back.alive) { r.target = back; r.turn = r.turn || 1.2; }
    }
    for (const q of R.proj) {
      if (q.owner === c || q.on) continue;
      const dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz);
      if (d > k.radius || q.deployed) continue;
      q.vx = dx / (d || 1) * 30; q.vz = dz / (d || 1) * 30; q.vy = Math.max(q.vy || 0, 6);
    }
    if (BALL) { const B = R.ball, dx = B.x - c.x, dz = B.z - c.z, d = Math.hypot(dx, dz); if (d < k.radius) { B.vx += dx / (d || 1) * 22; B.vz += dz / (d || 1) * 22; B.vy += 5; B.last = c; } }
    ev({ e: 'wave', c: c.id, x: r2(c.x), y: r2(Y), z: r2(c.z), r: k.radius });
  }
  function useRear(c) {
    if (!c.rear || c.rearN <= 0) { ev({ e: 'empty', c: c.id, w: 'rear' }); return; }
    const fx = Math.sin(c.h), fz = Math.cos(c.h), bx = c.x - fx * 3.8, bz = c.z - fz * 3.8;
    const by = c.y || 0;
    if (c.rear === 'oil') R.slicks.push({ id: R.nextId++, x: bx, y: by, z: bz, life: 20, owner: c, safe: 1 });
    else if (c.rear === 'mines') R.mines.push({ id: R.nextId++, x: bx, y: by, z: bz, arm: 0.7, life: 45, owner: c });
    else if (c.rear === 'flash') R.proj.push({ id: R.nextId++, type: 'flash', idx: c.idx, x: bx, y: by + 1, z: bz, vx: c.vx * 0.3 - fx * 6, vy: 3, vz: c.vz * 0.3 - fz * 6, life: 0.45, owner: c, age: 0 });
    else c.smokeT = 5;
    c.rearN--;
    ev({ e: 'drop', c: c.id, x: Math.round(bx), z: Math.round(bz), k: c.rear });
  }
  function pickup(c, p) {
    // race: no hoarding. Ammo refills up to the starting count, the item up to one load.
    const k = c.rkt, rCap = Math.max(1, (ARENA_MODE ? ammoMax(k) : ammoStart(k)) + c.ammoB);
    const pb = c.tr && c.tr.pad ? 1 : 0;   // (the pad trait: one more rocket, more armour)
    if (p.type === 'rocket') { if (c.rockets >= rCap + pb) return false; c.rockets = Math.min(rCap + pb, c.rockets + ammoPad(k) + pb); }
    else if (p.type === 'item') { const n = REAR_N[c.item] + (c.rearB || 0), cap = ARENA_MODE ? 2 * n : n; if (c.rearN >= cap) return false; c.rear = c.item; c.rearN = Math.min(cap, c.rearN + n); }
    else if (p.type === 'repair') { if (c.armor >= c.maxArmor) return false; c.armor = Math.min(c.maxArmor, c.armor + 35 + 15 * pb); }
    else if (p.type === 'shield') { if (c.shield >= 45) return false; c.shield = 50; c.shieldT = 15; }
    else return false;
    ev({ e: 'pick', c: c.id, type: p.type, rear: c.rear, n: c.rearN, rk: c.rockets });
    return true;
  }
  // (px, pz): where it hit, for the mechanical race; without it, the attacker's side, or all round
  function damage(c, amt, src, px, pz) {
    const dk = R.dk; R.dk = null;   // (what did it: only for the test benches' opts.dmgLog)
    if (BALL || (TRAIN && c.human)) return;
    if (!c.alive || c.finished || R.phase !== 'race' || c.invuln > 0) return;
    if (opts.dmgLog && src && src !== c) opts.dmgLog(dk || 'env', amt, src, c);
    if (SURV && src && src !== c && src.side === c.side) return;   // survival: humans together against the AI
    if (src && src !== c && !src.human && c.human) amt *= D.dmg;
    if (src && src !== c && c.ai && !c.human) c.ai.hitBy = { id: src.id, t: R.time };   // the AI knows where that came from
    if (MECH) amt = zoneHit(c, amt, px == null && src && src !== c ? src.x : px, pz == null && src && src !== c ? src.z : pz);
    const had = Math.max(0, c.armor) + (c.shield || 0);
    if (c.shield > 0) { const a = Math.min(c.shield, amt); c.shield -= a; amt -= a; }
    c.armor -= amt;
    if (src && src !== c) {
      c.lastHitBy = src; c.lastHitT = R.time;
      // damage credit: what actually came off the shield and armour, not the overkill
      const d = Math.max(0, Math.min(had, had - Math.max(0, c.armor) - (c.shield || 0)));
      src.dmgOut += d;
      const h = c.hurt[src.id];
      c.hurt[src.id] = { d: (h && R.time - h.t < C.ASSIST_T ? h.d : 0) + d, t: R.time };
    }
    if (c.human || (src && src.human)) ev({ e: 'hit', v: c.id, s: src && src !== c ? src.id : -1, a: r2(amt) });
    if (c.armor <= 0) kill(c, src);
  }
  // Who gets the point: whoever dealt the fatal blow. A death from a wall, a crash, a vent or a
  // barrel nobody shot goes to the last opponent who hit you in the previous 6 s (you were pushed
  // into it). Your own rocket or mine, or a death nobody caused: suicide, points off the score.
  // Everyone else who did at least ASSIST_MIN damage to the victim in the last ASSIST_T s gets an assist.
  const CREDIT_T = 6;
  function kill(c, src) {
    c.armor = 0; c.alive = false; c.wreckT = C.RESPAWN_DELAY; c.turboOn = false; c.respawnT = C.RESPAWN_DELAY; c.deaths++;
    c.vx += rnd(-4, 4); c.vz += rnd(-4, 4);
    const k = src && src !== c ? src : src !== c && c.lastHitBy && c.lastHitBy !== c && R.time - (c.lastHitT || 0) < CREDIT_T ? c.lastHitBy : null;
    if (k) k.kills++; else c.sui = (c.sui || 0) + 1;
    const bty = BOUNTY && k && c.id === R.bty;
    if (bty) { k.btyN = (k.btyN || 0) + 1; R.bty = -1; R.btyCd = 6; }
    const as = [];
    for (const id in c.hurt) {
      const h = c.hurt[id], a = R.cars[+id];
      if (a && a !== k && a !== c && R.time - h.t < C.ASSIST_T && h.d >= C.ASSIST_MIN) { a.assists++; as.push(a.id); }
    }
    c.hurt = {}; c.lastHitBy = null;
    if (SURV) {
      if (c.side === 1) c.respawnT = 9999;                   // enemies stay down until the next wave
      else if (R.lives > 0) { R.lives--; ev({ e: 'life', n: R.lives }); }
      else { c.respawnT = 9999; c.out = true; ev({ e: 'out', c: c.id }); }
    }
    ev({ e: 'boom', x: r2(c.x), y: r2(c.y || 0), z: r2(c.z), b: 1.25 });
    ev({ e: 'kill', v: c.id, k: k ? k.id : -1, own: src === c ? 1 : 0, as, bty: bty ? 1 : 0 });
  }
  const score = c => HILL ? Math.floor(c.hillT || 0) + (c.kills - (c.sui || 0)) * C.HILL_KILL : arenaScore(c.kills, c.assists, c.dmgOut, c.sui || 0) + (c.btyN || 0) * C.PTS_KILL;
  function respawn(c) {
    if (ARENA_MODE) {
      // reappear at the spawn point farthest from any living opponent
      let best = T.spawns[0], bd = -1;
      for (const sp of T.spawns) {
        let near = Infinity;
        for (const o of R.cars) if (o !== c && o.alive) near = Math.min(near, Math.hypot(o.x - sp[0], o.z - sp[1]));
        if (near > bd) { bd = near; best = sp; }
      }
      const h = Math.atan2(-best[0], -best[1]);
      Object.assign(c, { x: best[0], z: best[1], h, vx: 0, vz: 0, vF: 0, vL: 0, steerSm: 0, armor: c.maxArmor, alive: true, y: 0, vy: 0, air: false, shield: 0, shieldT: 0, invuln: 2, wreckT: 0, oil: 0, smokeT: 0, heat: 0, overheat: 0, rockets: Math.max(c.rockets, Math.min(2, ammoStart(c.rkt) + c.ammoB)), stunT: 0, burnT: 0, blindT: 0, teth: null, beamL: 0 });
      c.turretYaw = c.aimYaw = c.h; c.turretPitch = c.aimPitch = 0;
      ev({ e: 'respawn', c: c.id });
      return;
    }
    const i = (c.idx - 6 + N) % N;
    let lane = 0;
    for (const l of [0, -5, 5, -8, 8]) {
      const x = T.PX[i] + T.NX[i] * l, z = T.PZ[i] + T.NZ[i] * l;
      if (T.drums.some(d => (d.x - x) ** 2 + (d.z - z) ** 2 < 16)) continue;
      if (R.cars.every(o => o === c || (o.x - x) ** 2 + (o.z - z) ** 2 > 20)) { lane = l; break; }
    }
    Object.assign(c, {
      x: T.PX[i] + T.NX[i] * lane, z: T.PZ[i] + T.NZ[i] * lane, h: T.tangAng(i), idx: i, vx: 0, vz: 0, vF: 0, vL: 0, steerSm: 0,
      armor: c.maxArmor, alive: true, y: T.H ? T.H[i] : 0, vy: 0, air: false, gLast: undefined, shield: 0, shieldT: 0, invuln: 2, wreckT: 0, oil: 0, smokeT: 0, heat: 0, overheat: 0, rockets: Math.max(c.rockets, Math.min(2, ammoStart(c.rkt) + c.ammoB)), stunT: 0, burnT: 0, blindT: 0, teth: null, beamL: 0
    });
    c.turretYaw = c.aimYaw = c.h; c.turretPitch = c.aimPitch = 0;
    if (MECH) c.zd = [0.3, 0.3, 0.3, 0.3];   // a patched-up wreck, not a new car
    ev({ e: 'respawn', c: c.id });
  }
  function hitBarrel(b, amt, by) {
    if (!b.alive) return;
    b.hp -= amt; if (by) b.by = by;
    if (b.hp <= 0) { b.alive = false; b.t = 20; explode(b.x, b.z, b.by, 32, 6.5, null, b.y); }
  }
  // shortcut barricades: state reset for this race, knocked down by fire or by a car going through
  const GATES = T.gates || [], TRAPS = T.traps || [];
  for (const p of TRAPS) Object.assign(p, { st: 0, t: 0, cd: 0, by: -1 });
  for (const g of GATES) Object.assign(g, { alive: true, rise: 1, hp: GATE_HP, t: 0, by: -1, lastLeadLap: -1 });
  function gateDown(g, by) { g.alive = false; g.hp = 0; g.t = GATE_BACK; g.by = -1; ev({ e: 'gate', i: GATES.indexOf(g), x: r2(g.x), y: r2(g.y), z: r2(g.z), c: by ? by.id : -1 }); }
  function hitGate(g, dmg, owner) { if (!g.alive || g.svc || R.phase !== 'race') return; g.hp -= dmg; if (g.hp <= 0) gateDown(g, owner); }
  // traps: 0 idle, 1 lit (fires in 1 s), 2 burning for 3 s, then 10 s before it can be set off again
  function trapsStep(dt) {
    for (const p of TRAPS) {
      const along = c => (c.x - p.x) * p.tx + (c.z - p.z) * p.tz, onIt = c => c.alive && Math.abs(along(c)) < 3.5 && Math.abs((c.x - p.x) * -p.tz + (c.z - p.z) * p.tx) < p.half + 0.9 && Math.abs((c.y || 0) - p.y) < 2;
      if (p.st === 0) { if ((p.cd -= dt) <= 0 && R.phase === 'race') { const c = R.cars.find(onIt); if (c) { p.st = 1; p.t = 1; p.by = c.id; ev({ e: 'trap', i: TRAPS.indexOf(p), s: 1, c: c.id }); } } }
      else if (p.st === 1) { if ((p.t -= dt) <= 0) { p.st = 2; p.t = 3; ev({ e: 'trap', i: TRAPS.indexOf(p), s: 2 }); } }
      else {
        for (const c of R.cars) if (onIt(c) && !BALL) { c.burnT = Math.max(c.burnT || 0, 1.6); c.burnBy = R.cars[p.by] || null; }
        if ((p.t -= dt) <= 0) { p.st = 0; p.cd = 10; ev({ e: 'trap', i: TRAPS.indexOf(p), s: 0 }); }
      }
    }
  }
  const STRIPS = T.strips || [];
  for (const p of STRIPS) { p.lastBy = -1; p.lastT = -99; }
  function stripsStep() {
    for (const c of R.cars) {
      if (!c.alive || c.air) { c.onStrip = -1; continue; }
      let on = -1;
      for (let i = 0; i < STRIPS.length; i++) {
        const p = STRIPS[i], dx = c.x - p.x, dz = c.z - p.z;
        if (Math.abs(dx * p.tx + dz * p.tz) < STRIP_LEN / 2 && Math.abs(dx * p.nx + dz * p.nz) < STRIP_HALF && Math.abs((c.y || 0) - p.y) < 1.5) { on = i; break; }
      }
      if (on >= 0 && c.onStrip !== on && R.phase === 'race') {
        const p = STRIPS[on], lat = (c.x - p.x) * p.nx + (c.z - p.z) * p.nz;
        const ok = p.kind === 'wake' ? p.lastBy >= 0 && p.lastBy !== c.id && R.time - p.lastT < 2
          : p.kind === 'clean' ? c.vF > 0.88 * C.BASE_MAX * (c.spd || 1) && Math.abs(lat) < 1.6 && R.time - (c.wallT || -99) > 2.5
          : p.kind === 'chain' ? !!c.lastStrip && R.time - c.lastStrip.t < 6
          : p.kind === 'slide' ? !!c.slideOn : false;
        if (ok) { c.stripT = STRIP_T; c.lastStrip = { i: on, t: R.time }; ev({ e: 'strip', i: on, c: c.id }); }
        else if (c.human) ev({ e: 'stripMiss', i: on, c: c.id });
        p.lastBy = c.id; p.lastT = R.time;
      }
      c.onStrip = on;
    }
  }
  // service gates: up when the leader passes the fork, for 6 s (and only shut once nobody is under it)
  let svcLead = null;
  function inLaneBefore(c, g) {
    if (!c.alive || c.finished || !c.dirt || !T.inCut) return false;
    const h = T.inCut(c.x, c.z, 0); if (!h || h.sc !== g.cut) return false;
    return (c.x - g.x) * g.tx + (c.z - g.z) * g.tz < 0.5;
  }
  function gatesStep(dt) {
    if (GATES.some(g => g.svc)) {
      let L = null; for (const c of R.cars) if (c.alive && !c.finished && (!L || c.progress > L.progress)) L = c;
      for (const g of GATES) if (g.svc) {
        if (L && g.alive && R.phase === 'race') { let d = L.idx - g.trig; if (d < -N / 2) d += N; if (d >= 0 && d < 12 && g.lastLeadLap !== Math.floor(L.progress / N)) { g.lastLeadLap = Math.floor(L.progress / N); g.alive = false; g.t = 6; ev({ e: 'gate', i: GATES.indexOf(g), x: r2(g.x), y: r2(g.y), z: r2(g.z), c: -1, svc: 1 }); } }
      }
      svcLead = L;
    }
    for (const g of GATES) {
      if (g.alive && g.rise < 1) g.rise = Math.min(1, g.rise + dt / GATE_RISE);   // coming up out of the ground
      // (it waits for anyone already in the lane on the way to it)
      if (g.svc) { if (!g.alive && (g.t -= dt) <= 0 && R.cars.every(c => Math.hypot(c.x - g.x, c.z - g.z) > 6 && !inLaneBefore(c, g))) { g.alive = true; g.rise = 0; ev({ e: 'gate', i: GATES.indexOf(g), up: 1, svc: 1 }); } continue; }
      if (!g.alive && g.by >= 0) { const c = R.cars[g.by]; gateDown(g, c); if (c) damage(c, 8, null); continue; }   // rammed through (the collision flagged it)
      if (!g.alive && (g.t -= dt) <= 0 && R.cars.every(c => Math.hypot(c.x - g.x, c.z - g.z) > 9)) { g.alive = true; g.rise = 0; g.hp = GATE_HP; ev({ e: 'gate', i: GATES.indexOf(g), up: 1 }); }
    }
  }
  // returns what the armour bar takes: the zone's plates keep out part of the hit
  function zoneHit(c, amt, px, pz) {
    const zd = c.zd, P = c.zprot, k = amt / (c.maxArmor * 0.55);
    if (px == null) { const p = (P[0] + P[1] + P[2] + P[3]) / 4; for (let i = 0; i < 4; i++) zd[i] = Math.min(1, zd[i] + k * 0.3 * (1 - P[i])); return amt * (1 - 0.7 * p); }
    const dx = px - c.x, dz = pz - c.z, fwd = dx * Math.sin(c.h) + dz * Math.cos(c.h), left = dx * Math.cos(c.h) - dz * Math.sin(c.h);
    const z = Math.abs(fwd) > Math.abs(left) * 1.2 ? (fwd > 0 ? 0 : 1) : (left > 0 ? 2 : 3), was = zd[z];
    zd[z] = Math.min(1, was + k * (1 - P[z]));
    if (was < 0.75 && zd[z] >= 0.75 && c.human) ev({ e: 'zone', c: c.id, z });
    return amt * (1 - 0.7 * P[z]);
  }
  // the pit: crossing the line mends 40 % of every zone (and the wreck that respawns comes back whole)
  function zoneFix(c) { if (!MECH || !c.zd.some(v => v > 0.05)) return; for (let i = 0; i < 4; i++) c.zd[i] = Math.max(0, c.zd[i] - 0.4); ev({ e: 'fix', c: c.id }); }
  function explode(x, z, owner, dmg, radius, direct, y = 0, small = false) {
    ev({ e: 'boom', x: r2(x), y: r2(y), z: r2(z), b: small ? 0.55 : 1 });
    for (const b of R.barrels) if (b.alive && Math.hypot(b.x - x, b.z - z, b.y - y) < radius) hitBarrel(b, 25, owner);
    if (GATES.length) for (const g of GATES) if (g.alive && Math.abs(g.y - y) < 4 && Math.abs((x - g.x) * g.tx + (z - g.z) * g.tz) < radius + 0.5 && Math.abs((x - g.x) * g.nx + (z - g.z) * g.nz) < g.half + radius) hitGate(g, dmg * 1.5, owner);
    for (const c of R.cars) {
      const d = Math.hypot(c.x - x, c.z - z, (c.y || 0) - y);
      if (d > radius && c !== direct) continue;
      const k = c === direct ? 1 : 1 - d / radius * 0.7;
      const nx = (c.x - x) / (d || 1), nz = (c.z - z) / (d || 1), push = 16 * k * (small ? 0.4 : 1) / (c.mass || 1);
      c.vx += nx * push; c.vz += nz * push;
      if (c.alive) c.h += rnd(-0.5, 0.5) * k;
      damage(c, dmg * k * (c === owner ? 0.5 : 1), owner, x, z);
    }
    if (BALL) {
      const B = R.ball, d = Math.hypot(B.x - x, B.z - z, B.y - y), rr = radius * 1.4;
      if (d < rr) {
        const k = 1 - d / rr * 0.6, push = 26 * k * (small ? 0.5 : 1);
        B.vx += (B.x - x) / (d || 1) * push; B.vz += (B.z - z) / (d || 1) * push; B.vy += push * 0.2; B.last = owner;
      }
    }
  }

  // ---------- physics (shared with client-side prediction) ----------
  const WALL_MIN = ARENA_MODE ? 15 : 9, WALL_K = ARENA_MODE ? 0.3 : 0.6;
  function onWall(c, vn, wx, wz) {
    if (vn > 3) c.wallT = R.time;
    if (vn > WALL_MIN) {
      damage(c, (vn - WALL_MIN) * WALL_K, null, wx, wz);
      ev({ e: 'sp', x: r2(wx), y: r2((c.y || 0) + 1), z: r2(wz), n: 10, s: 9 });
      ev({ e: 'thud', x: r2(wx), z: r2(wz), k: r2(vn / 40), c: c.id });
    } else if (vn > 2 && Math.random() < 0.3) ev({ e: 'sp', x: r2(wx), y: r2((c.y || 0) + 0.8), z: r2(wz), n: 2, s: 5 });
  }
  const stepCar = (c, ctl, dt) => carPhysics(T, c, ctl, dt, onWall);
  const crash = (c, amt, src, imp) => { if (opts.crashLog) opts.crashLog.push({ car: c.loadout.car, by: src.loadout.car, amt, imp }); R.dk = 'ram'; damage(c, amt, src); };
  // turbo earned by driving well: slipstream behind a car, a near miss when overtaking, a long drift
  function driveBonuses(dt) {
    const cars = R.cars;
    for (const a of cars) {
      a.draft = 0; if (a.nearT > 0) a.nearT -= dt; if (a.sayT > 0) a.sayT -= dt;
      if (!a.alive) continue;
      const sp = Math.hypot(a.vx, a.vz), fx = Math.sin(a.h), fz = Math.cos(a.h), tr = a.tr || {}, dk = tr.draft || 1, dReach = 16 + 8 * (dk - 1);
      if (sp > 18) for (const b of cars) {
        if (b === a || !b.alive || Math.abs((a.y || 0) - (b.y || 0)) > 2) continue;
        const rx = b.x - a.x, rz = b.z - a.z, ahead = rx * fx + rz * fz, side = Math.abs(rx * fz - rz * fx);
        if (ahead > 4 && ahead < dReach && side < 1.8 + 0.4 * (dk - 1)) a.draft = 1;
        if (Math.abs(ahead) < 2.5 && side > 2.4 && side < 3.4 && sp - Math.hypot(b.vx, b.vz) > 6 && !(a.nearT > 0)) {
          a.nitro = Math.min(1, a.nitro + 0.12 * (tr.near || 1) * (a.tCharge || 1)); a.nearT = 2; ev({ e: 'boost', c: a.id, k: 'near' });
        }
      }
      if (a.draft) { a.nitro = Math.min(1, a.nitro + dt * 0.09 * dk * (a.tCharge || 1)); a.draftT = (a.draftT || 0) + dt; } else a.draftT = 0;
      a.driftT = a.slideOn ? (a.driftT || 0) + dt : 0;
      if (!(a.sayT > 0)) {
        if (a.draftT > 1.2) { ev({ e: 'boost', c: a.id, k: 'draft' }); a.sayT = 8; }
        else if (a.driftT > 1.2) { ev({ e: 'boost', c: a.id, k: 'drift' }); a.sayT = 8; }
      }
    }
  }
  function carCollisions() {
    const cars = R.cars;
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      if (Math.abs((a.y || 0) - (b.y || 0)) > 2) continue;
      const hit = carContact(a, b);
      if (!hit) continue;
      const { nx, nz, pen } = hit;
      const ma = (a.alive ? 1 : 4) * (a.mass || 1), mb = (b.alive ? 1 : 4) * (b.mass || 1), wa = mb / (ma + mb), wb = ma / (ma + mb);
      a.x -= nx * pen * wa; a.z -= nz * pen * wa; b.x += nx * pen * wb; b.z += nz * pen * wb;
      const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
      if (rv >= 0) continue;
      const jj = -1.3 * rv;
      a.vx -= nx * jj * wa; a.vz -= nz * jj * wa; b.vx += nx * jj * wb; b.vz += nz * jj * wb;
      const imp = -rv;
      // the ram trait: a hit it lands (it drives into the other) fills its turbo
      if (imp > 3) for (const [p, q, sg] of [[a, b, 1], [b, a, -1]]) if (p.tr && p.tr.ram && p.alive && ((p.vx * nx + p.vz * nz) * sg) > 2) p.nitro = Math.min(1, p.nitro + 0.05 * Math.min(2, imp / 6));
      if (imp > 3) {
        const mx = hit.x, mz = hit.z;
        ev({ e: 'sp', x: r2(mx), y: r2((a.y || 0) + 1), z: r2(mz), n: Math.min(14, imp | 0), s: 7 });
        ev({ e: 'thud', x: r2(mx), z: r2(mz), k: r2(imp / 35), c: a.id, c2: b.id });
      }
      const aRam = Math.sin(a.h) * nx + Math.cos(a.h) * nz > 0.6;
      const bRam = -(Math.sin(b.h) * nx + Math.cos(b.h) * nz) > 0.6;
      if (opts.crashOld) {   // (previous model, kept only to compare in tests)
        if (imp > 7) { const dmg = (imp - 7) * 0.5; crash(a, dmg * (aRam ? 0.4 : 1), b, imp); crash(b, dmg * (bRam ? 0.4 : 1), a, imp); }
        continue;
      }
      // Crash damage from the energy of the impact: E = 1/2 * mu * v^2, with v the closing speed and
      // mu = ma*mb/(ma+mb) the reduced mass. The lighter car takes the bigger share (its change of
      // speed is bigger): mb/(ma+mb) for a. Small bumps (closing speed under 7 m/s) do nothing.
      // Hitting nose-first spares the rammer; the Bélier's plow spares it more and hits harder.
      const Ma = a.mass || 1, Mb = b.mass || 1, mu = Ma * Mb / (Ma + Mb);
      const E = 0.5 * mu * imp * imp, E0 = 0.5 * mu * 49;
      if (E > E0) {
        const dmg = Math.min(C.CRASH_MAX, (E - E0) * C.CRASH_K);
        const ramA = aRam ? (a.ramK || 0.4) : 1, ramB = bRam ? (b.ramK || 0.4) : 1;
        crash(a, dmg * 2 * Mb / (Ma + Mb) * ramA * (bRam ? b.ramHit || 1 : 1) * (b.hitK || 1), b, imp);
        crash(b, dmg * 2 * Ma / (Ma + Mb) * ramB * (aRam ? a.ramHit || 1 : 1) * (a.hitK || 1), a, imp);
      }
    }
  }

  // ---------- AI ----------
  function aiControl(c, dt, armed) {
    const a = c.ai, spd = c.vF, P = STY(c);
    const ctl = { throttle: true, brake: false, steer: 0, drift: false, turbo: false };
    if (a.blind > 0) a.blind -= dt;
    a.laneT -= dt; a.padLock -= dt;
    // mistakes (recruits, now and then in a bend): brakes late and runs wide
    if (a.lapse > 0) a.lapse -= dt;
    else if (D.slip > 0 && R.phase === 'race' && (a.slipT -= dt * D.slip) <= 0) { a.slipT = rnd(7, 15); a.lapse = rnd(0.5, 0.9); a.lapseDir = Math.random() < 0.5 ? -1 : 1; }
    if (a.padLock <= 0) {
      let want = null;
      if (c.armor < 0.6 * c.maxArmor) want = 'repair'; else if (c.rockets < Math.min(3, ammoStart(c.rkt))) want = 'rocket'; else if (c.rearN <= 0) want = 'item';
      const rcap = ammoStart(c.rkt) + c.ammoB;
      if (want) for (const p of R.pads) {
        if (!p.active || p.type !== want || (want === 'rocket' && c.rockets >= rcap)) continue;
        let ahead = p.gi - c.idx; if (ahead < 0) ahead += N;
        if (ahead > 15 && ahead < 110) { a.laneTarget = p.lat; a.laneT = 2; a.padLock = 1.5; break; }
      }
    }
    // boost strips: the better ones know them and line up (slide strips: drift over them)
    a.slideFor = -1;
    if (D.strip && STRIPS.length && a.padLock <= 0) for (let i = 0; i < STRIPS.length; i++) {
      const p = STRIPS[i]; let ahead = p.i - c.idx; if (ahead < -N / 2) ahead += N;
      if (ahead < -3 || ahead > 70) continue;
      const key = i + ':' + Math.floor(c.progress / N);
      if (a.stripKey !== key) { a.stripKey = key; a.stripGo = Math.random() < D.strip && (p.kind !== 'wake' || R.cars.some(o => o !== c && o.alive && ((o.idx - c.idx + N) % N) < 45)); }
      if (a.stripGo) { a.laneTarget = p.lat; a.laneT = 1; if (p.kind === 'slide' && ahead < 14) a.slideFor = i; }
      break;
    }
    if (a.laneT <= 0) { a.laneT = rnd(2, 5); a.laneTarget = rnd(-6.5, 6.5); }
    // drums ahead: line up on the open side of the next one
    let weave = false;
    for (const d of T.drums) {
      let ahead = d.i - c.idx; if (ahead < -N / 2) ahead += N;
      if (ahead > -2 && ahead < 26) { a.laneTarget = d.lat > 0 ? d.lat - 5.6 : d.lat + 5.6; a.laneT = 0.6; weave = true; break; }
    }
    a.lane += (a.laneTarget - a.lane) * Math.min(1, dt * (weave ? 3 : 1.1));
    for (const s of R.slicks) {
      const dx = s.x - c.x, dz = s.z - c.z;
      if (dx * dx + dz * dz < 900 && s.owner !== c && dx * Math.sin(c.h) + dz * Math.cos(c.h) > 0) a.laneTarget = clamp(a.lane + (T.lateral(s.x, s.z, c.idx) > a.lane ? -5 : 5), -7, 7);
    }
    // (look-ahead in samples, scaled so it is the same distance in metres on a long circuit)
    const segK = T.SEG > 2 ? 1.75 / T.SEG : 1, look = Math.floor((12 + Math.abs(spd) * 0.55) * segK);
    // shortcuts: decide once per lap on the way in, then follow the lane to its end
    if (T.cuts.length && !c.finished) {
      const lap = Math.floor(c.progress / N);
      if (a.cut == null) T.cuts.forEach((sc, k) => {
        let ahead = sc.a - c.idx; if (ahead < 0) ahead += N;
        const key = lap * 10 + k;
        if (ahead > 8 && ahead < 70 && a.cutSeen !== key) { a.cutSeen = key; const gt = sc.gate, eta = (ahead * T.SEG + (gt ? gt.j * 1.5 : 0)) / Math.max(12, Math.abs(spd)), svcShut = gt && gt.svc && (gt.alive || gt.t < eta + 1.2); if (!svcShut && Math.random() < (opts.cutRate != null ? opts.cutRate : sc.wide ? 0.5 : 0.3 + 0.3 * D.aggr) * (gt && gt.alive ? 0.5 : 1)) a.cut = k; /* a standing barricade: fewer try, and they go through it flat out */ }
      });
      // ran wide into a shortcut's mouth without meaning to: take it rather than fight its walls
      if (a.cut == null && c.dirt) { const h = T.inCut(c.x, c.z, 0); if (h && h.o < 2 && !(h.sc.gate && h.sc.gate.alive)) a.cut = T.cuts.indexOf(h.sc); }
      if (a.cut != null) {
        const sc = T.cuts[a.cut]; let into = c.idx - sc.a; if (into < -N / 2) into += N;
        if (into > (sc.b - sc.a) - 6 || into < -90) a.cut = null;
        // its service gate is coming up and the car is not through yet: back to the main road
        const gt = sc.gate;
        if (a.cut != null && gt && gt.svc && gt.alive && !(c.dirt && (T.inCut(c.x, c.z, 0) || {}).sc === sc)) { const al = (c.x - gt.x) * gt.tx + (c.z - gt.z) * gt.tz; if (al < 1) a.cut = null; }
      }
    }
    let tx, tz, bend;
    const sc = a.cut != null ? T.cuts[a.cut] : null;
    let into = sc ? c.idx - sc.a : 0; if (into < -N / 2) into += N;
    if (sc && into > -14) {
      const j = Math.max(0, sc.nearest(c.x, c.z));
      // missed the way in (still on the main road, past the fork and away from the lane): give up
      if (!c.dirt && into > 12 && Math.abs(sc.lateral(c.x, c.z, j)) > sc.half + 2) a.cut = null;
      // short aim until on the dirt, so the line in never cuts through the wall
      const lj = Math.round(look * T.SEG / 1.5 * (c.dirt || j > 20 ? 1 : 0.4)), jt = Math.min(sc.M - 1, j + lj), jf = Math.min(sc.M - 1, j + lj * 2 + 12);
      // the slalom line between the pillars, read a little ahead (not as far as the steering target)
      const ja = Math.min(sc.M - 1, j + Math.min(lj, 14)), lat = sc.aiLat[ja];
      tx = sc.PX[ja] + sc.NX[ja] * lat; tz = sc.PZ[ja] + sc.NZ[ja] * lat;
      bend = Math.abs(wrapA(Math.atan2(sc.TX[jf], sc.TZ[jf]) - Math.atan2(sc.TX[j], sc.TZ[j]))) + 0.15;
    } else {
      const ti = (c.idx + look) % N;
      const far = (c.idx + look * 2 + Math.round(20 * segK)) % N;
      const turn = wrapA(T.tangAng(far) - T.tangAng(c.idx));
      bend = Math.abs(turn);
      // lining up for a shortcut: stay near the middle so the entry is clean
      let lane = sc ? a.lane * 0.3 : a.lane;
      if (!sc) {
        // racing line: hug the inside of the coming bend (the better the driver, the closer)
        const ta = T.tangAng(ti), inSide = Math.sign(turn) * Math.sign(T.NX[ti] * Math.cos(ta) - T.NZ[ti] * Math.sin(ta));
        const w = clamp(bend / 0.7, 0, 1) * clamp(D.line * P.line, 0, 1);
        lane += (inSide * (C.HALF_W - 2.6) - lane) * w;
        // the brute steers into the car it is after
        const vt = a.target && a.vis[a.target.id] ? a.target : null;
        if (P.ram && vt && armed && R.raceTime >= ARM) {
          const dx = vt.x - c.x, dz = vt.z - c.z, d = Math.hypot(dx, dz), fwd = (dx * Math.sin(c.h) + dz * Math.cos(c.h)) / Math.max(d, 1);
          if (d < 22 && fwd > 0.6) lane += (clamp(T.lateral(vt.x, vt.z, ti), -C.HALF_W + 2, C.HALF_W - 2) - lane) * 0.75;
        }
        // a driving mistake: drifts wide
        if (a.lapse > 0) lane += a.lapseDir * 3;
        // passing a shortcut it does not take: keep off the side its mouth opens on
        for (const k of T.cuts) {
          let into2 = c.idx - k.a; if (into2 < -N / 2) into2 += N; if (into2 > N / 2) into2 -= N;
          if (into2 < -40 || into2 > 50) continue;
          if (k.mouth === undefined) { const m = Math.min(k.M - 1, 12); k.mouth = Math.sign(T.lateral(k.PX[m], k.PZ[m], T.nearest(k.PX[m], k.PZ[m], k.a))) || 1; }
          if (lane * k.mouth > 2) lane = 2 * k.mouth;
        }
      }
      tx = T.PX[ti] + T.NX[ti] * lane; tz = T.PZ[ti] + T.NZ[ti] * lane;
    }
    let diff = wrapA(Math.atan2(tx - c.x, tz - c.z) - c.h);
    if (a.blind > 0) diff += Math.sin(R.time * 3.3 + a.seed) * 0.5;
    // rubber band against the leading human
    let mul = D.rs || D.speed;   // (rs: the race pace; speed: arena and ball)
    const hs = humanCars().filter(h => !h.finished);
    if (R.phase === 'race' && hs.length) {
      const ref = Math.max.apply(null, hs.map(h => h.progress));
      const lead = c.progress - ref;
      // far ahead it lifts a little (the racer and the legend less), far behind it pushes
      mul *= lead > 240 ? (P.ahead || D.ahead) : lead < -240 ? 1.05 : 1;
    }
    if (c.finished) mul *= 0.65;
    c.speedMul += (mul - c.speedMul) * Math.min(1, dt);
    let targetSpd = C.BASE_MAX * (c.spd || 1) * c.speedMul;
    if (sc && into > -14) targetSpd *= 1 - Math.min(0.4, bend * D.corner);
    else targetSpd = Math.min(targetSpd, aiCornerSpeed(c, D));
    targetSpd += a.lapse > 0 ? 8 : 0;
    ctl.steer = clamp(diff * 1.5 / (c.steerK || 1), -1, 1);   // (gentle: a twitchy hand weaves and scrubs speed off)
    ctl.throttle = spd < targetSpd;
    ctl.brake = spd > targetSpd + 3;
    ctl.drift = (bend > 0.85 && spd > 22 && Math.abs(diff) > 0.25) || (a.slideFor >= 0 && spd > 18 && Math.abs(diff) > 0.12);
    // turbo: the good drivers save it for the straights, the recruits fire it off at random
    ctl.turbo = bend < 0.15 && c.nitro > 0.45 && (D.line >= 0.6 ? bend < 0.08 || c.nitro > 0.9 : Math.sin(R.time * 0.7 + a.seed) > 0.2);
    if (a.lapse > 0) ctl.steer *= 0.6;
    aiGlanceDrive(c, ctl);
    if (a.reverse > 0) {
      a.reverse -= dt; ctl.throttle = false; ctl.brake = true; ctl.turbo = false; ctl.drift = false; ctl.steer = -Math.sign(diff || 1);
    } else if (Math.abs(spd) < 3 && R.phase === 'race') {
      a.stuck += dt; if (a.stuck > 1.3) { a.reverse = 1.1; a.stuck = 0; }
    } else a.stuck = 0;
    if (!armed || c.finished || R.raceTime < ARM) { c.aimYaw = c.h; c.aimPitch = 0; return ctl; }
    aiCombat(c, dt);
    return ctl;
  }
  // the fastest a car can go now and still make every bend ahead (its own grip, braking ~ 34 m/s²);
  // the line across the road opens a bend up, the more so for the good drivers
  function aiCornerSpeed(c, D) {
    const K = T.curv || (T.curv = trackCurvature(T)), ds = T.SEG || 1.5, aL = C.A_LAT * (c.gripK || 1) * (c.zd ? mechK(c.zd)[3] : 1) * (D.lat || 0.9);
    let v = 1e9;
    for (let s = 0; s * ds < 150; s += 2) {
      const k = K[(c.idx + s) % N], r = 1 / Math.max(k, 1e-4) + 6 * D.line;
      const vs = Math.sqrt(aL * r + 68 * s * ds);
      if (vs < v) v = vs;
    }
    return v;
  }
  // ---------- AI perception ----------
  // An AI sees what a driver would: the cars in a cone ahead of where it looks (its gaze is its heading,
  // unless it glances back), not behind walls, plus any car right beside it. Cars behind are only known
  // through the mirror. It fires only after a reaction time, and never turns its gun beyond what it
  // can see. Looking back at a car behind takes its eyes off the road: it drives blind for a moment.
  const STY = c => AI_STYLES[c.ai.style] || AI_STYLES.chasseur;
  function aiSees(c, o, d, cone) {
    const rel = Math.abs(wrapA(Math.atan2(o.x - c.x, o.z - c.z) - c.ai.gaze));
    if (d < 7 && rel < AI_AIM_ARC) return true;   // right beside it: seen from the corner of the eye
    if (rel > cone) return false;
    if (T.clearLine && d > 10 && !T.clearLine(c.x, c.z, o.x, o.z, Math.max(c.y || 0, o.y || 0))) return false;   // arena cover
    return true;
  }
  function aiPickTarget(c, dt) {
    const a = c.ai, P = STY(c), now = R.time;
    if (a.pickT === now) return;   // (arena calls it twice per step)
    a.pickT = now;
    if (a.glance > 0) { a.glance -= dt; if (a.glance <= 0 || !a.glanceAt || !a.glanceAt.alive) { a.glance = 0; a.glanceAt = null; } }
    a.glanceCd -= dt;
    a.gaze = a.glance > 0 ? Math.atan2(a.glanceAt.x - c.x, a.glanceAt.z - c.z) : c.h;
    a.retarget -= dt;
    if (a.retarget > 0) return;
    a.retarget = 0.15;
    // in the open arena a driver can watch further round (like a human turning the camera)
    const cone = (ARENA_MODE ? AI_AIM_ARC : D.fov) * P.fov;
    let best = Infinity, pick = null, back = null, backD = Infinity;
    const vis = {};
    for (const o of R.cars) {
      if (o === c || !o.alive || o.finished || o.invuln > 0 || (SURV && o.side === c.side)) { delete a.mem[o.id]; continue; }
      const d = Math.hypot(o.x - c.x, o.z - c.z);
      if ((d > 58 && !SURV) || Math.abs((o.y || 0) - (c.y || 0)) > (SURV ? 8 : 5)) continue;   // survival: the waves hunt the players wherever they are
      const seen = a.blind <= 0 && aiSees(c, o, d, cone);
      let m = a.mem[o.id];
      if (seen) {
        vis[o.id] = true;
        if (!m || now - m.t > 0.6) m = a.mem[o.id] = { since: now, t: now };   // newly spotted: the reaction time starts
        else m.t = now;
        // shot at by it: the AI was already looking for it, it reacts faster
        if (a.hitBy && a.hitBy.id === o.id && now - a.hitBy.t < 3) m.since = Math.min(m.since, now - D.react * 0.5);
      } else if (d < 40 && a.blind <= 0) {
        // behind it (in the mirror, or a shot from there): known, not in sight
        const hit = a.hitBy && a.hitBy.id === o.id && now - a.hitBy.t < 3;
        const dd = d - (hit ? 30 : 0) - (o.human ? 8 * P.hunt : 0);
        if (dd < backD) { backD = dd; back = o; }
      }
      if (!seen && !SURV && !(m && now - m.t < 2.5)) continue;   // out of sight: remembered for a moment
      const score = d - (o.human ? 18 * D.aggr * P.hunt : 0) - (BOUNTY && o.id === R.bty ? 20 : 0) + (seen ? 0 : 15)
        - (a.hitBy && a.hitBy.id === o.id && now - a.hitBy.t < 4 ? 15 : 0) - (o === a.target ? 6 : 0);
      if (score < best) { best = score; pick = o; }
    }
    a.vis = vis; a.target = pick;
    // a car behind (in the mirror, or one that just shot it): maybe glance back at it
    if (back && a.glance <= 0 && a.glanceCd <= 0 && c.gun.mount !== 'fixed' && !c.finished) {
      const hit = a.hitBy && a.hitBy.id === back.id && now - a.hitBy.t < 3;
      if (Math.random() < 0.15 * D.glance * P.glance * (hit ? 4 : 1)) {
        a.glance = rnd(0.7, 1.2); a.glanceAt = back; a.glanceCd = rnd(4, 8); a.glSteer = null;
      } else a.glanceCd = 0.5;
    }
  }
  // looking back: the wheel is held where it was, no turbo, no drift
  function aiGlanceDrive(c, ctl) {
    const a = c.ai;
    if (a.glance > 0) { if (a.glSteer == null) a.glSteer = ctl.steer; ctl.steer = a.glSteer; ctl.turbo = false; ctl.drift = false; }
    else a.glSteer = null;
  }
  // can it shoot this car now? (in sight, and the reaction time has passed)
  function aiCanFire(c, t) {
    const a = c.ai, m = a.mem[t.id];
    return !!(a.vis[t.id] && m && R.time - m.since >= D.react * STY(c).react);
  }
  function aiCombat(c, dt) {
    const a = c.ai;
    aiPickTarget(c, dt);
    const t = a.target;
    const g = c.gun;
    if (t && t.alive) {
      const d = Math.hypot(t.x - c.x, t.z - c.z), lead = g.kind === 'beam' ? 0 : g.kind === 'grenade' ? 2 * g.speed * Math.sin(grenTheta(grenPitch(g, d))) / GREN_G : d / (g.speed || 165);
      const px = t.x + (t.vx - c.vx) * lead, pz = t.z + (t.vz - c.vz) * lead;
      // aim error: larger just after spotting the car, then it settles
      const m = a.mem[t.id], acq = m ? R.time - m.since : 0, fire = aiCanFire(c, t);
      const err = (1 - D.acc) * 0.35 * Math.sin(R.time * 2.1 + a.seed) * (1 + 1.5 * Math.max(0, 1 - acq / 1.2)) + (1 - D.acc) * 0.06 * Math.sin(R.time * 7.3 + a.seed * 3);
      // it cannot point the gun where it is not looking
      const want = Math.atan2(px - c.x, pz - c.z) + err;
      c.aimYaw = wrapA(a.gaze + clamp(wrapA(want - a.gaze), -AI_AIM_ARC, AI_AIM_ARC));
      if (g.kind === 'grenade') { const dd = Math.hypot(px - c.x, pz - c.z); c.aimPitch = grenPitch(g, dd); }
      else c.aimPitch = Math.atan2((t.y || 0) + 1.1 - ((c.y || 0) + C.GUN_Y), Math.max(d, 1));
      const angT = Math.abs(wrapA(Math.atan2(px - c.x, pz - c.z) - c.turretYaw));
      const onTarget = g.mount === 'fixed' ? angT < FIXED_ARC * 0.8 : g.kind === 'grenade' ? Math.abs(wrapA(c.turretYaw - c.aimYaw)) < 0.05 && Math.abs(c.turretPitch - clamp(c.aimPitch, C.PITCH_MIN, C.PITCH_MAX)) < 0.03 : Math.abs(wrapA(c.turretYaw - c.aimYaw)) < 0.18;
      a.trigger -= dt;
      if (a.trigger <= 0) a.trigger = c.heat > 0.7 ? rnd(0.8, 1.6) : rnd(-1.2, -0.4);
      const reach = gunReach(g) * 1.05;
      if (fire && onTarget && a.trigger < 0 && c.heat < 0.82 && d < reach && (g.kind !== 'grenade' || d > 8)) fireGun(c, 0.6);
      if (fire && c.rockets > 0 && c.rocketCd <= 0) {
        const ang = Math.abs(wrapA(Math.atan2(t.x - c.x, t.z - c.z) - c.h)), angTu = Math.abs(wrapA(Math.atan2(t.x - c.x, t.z - c.z) - c.turretYaw)), k = c.rkt, p = dt * D.aggr * STY(c).aggr;
        if (k === ROCKETS.homing) { if (d < 80 && ang < 0.6 && Math.random() < p * 1.2) fireRocket(c, t.id); }
        else if (k === ROCKETS.salvo) { if (d < 50 && ang < 0.12 && Math.random() < p * 2) fireRocket(c); }
        else if (k.kind === 'wave') { if (d < k.radius * 0.6 && Math.random() < p * 3) fireRocket(c); }
        else if (k.kind === 'harpoon') { if (d > 18 && d < k.range * 0.85 && angTu < 0.08 && Math.random() < p * 1.5) fireRocket(c); }
        else if (k.kind === 'emp') { if (d < 45 && angTu < 0.1 && Math.random() < p * 1.5) fireRocket(c); }
        else if (k.kind === 'sticky') { if (d < 55 && angTu < 0.08 && Math.random() < p * 2) fireRocket(c); }
        else if (k.kind === 'vortex') { if (d > 20 && d < 50 && angTu < 0.1 && Math.random() < p * 0.8) fireRocket(c); }
        else if (!k.kind && d < 65 && ang < 0.05 + D.acc * 0.04 && Math.random() < p * 2.2) fireRocket(c);
      }
    } else { c.aimYaw = a.gaze; c.aimPitch = 0; }
    // shock wave also bats away incoming rockets
    if (c.rkt.kind === 'wave' && c.rockets > 0 && c.rocketCd <= 0)
      for (const r of R.rockets) if (r.owner !== c && Math.hypot(r.x - c.x, r.z - c.z) < 12 && Math.random() < dt * 6 * D.aggr) { fireRocket(c); break; }
    if (c.rear && c.rearN > 0) {
      for (const o of R.cars) {
        if (o === c || !o.alive) continue;
        const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz);
        if (d < 4 || d > 24) continue;
        const behind = -(dx * Math.sin(c.h) + dz * Math.cos(c.h)) / d;
        if (behind > 0.85 && Math.random() < dt * 1.5 * D.aggr * STY(c).rear) { useRear(c); break; }
      }
    }
  }
  // Arena AI: hunt a target (circling it), grab pads when hurt, wander otherwise; steer around cover.
  // training: swap weapons on the fly ("gun|rocket|item") and keep the racks full
  function trainKit(c, wp) {
    if (typeof wp === 'string' && wp !== c.trainWp) {
      const [g, r, it] = wp.split('|');
      if (GUNS[g] && ROCKETS[r] && ITEMS[it]) {
        c.trainWp = wp; const L = c.loadout = Object.assign({}, c.loadout, { gun: g, rocket: r, item: it });
        c.gun = carGun(L); c.rkt = ROCKETS[r]; c.item = it; c.rear = it; c.heat = 0; c.overheat = 0; c.beamL = 0; c.teth = null;
      }
    }
    c.rockets = Math.max(c.rockets, ammoMax(c.rkt) + c.ammoB); c.rear = c.item; c.rearN = Math.max(c.rearN, REAR_N[c.item] || 1);
  }
  function aiArena(c, dt, armed) {
    const a = c.ai, spd = c.vF;
    const ctl = { throttle: true, brake: false, steer: 0, drift: false, turbo: false };
    if (a.blind > 0) a.blind -= dt;
    a.wt -= dt;
    aiPickTarget(c, dt);
    let dx, dz;
    const t = a.target && a.target.alive ? a.target : null;
    let pad = null;
    {
      let bd = 70;
      for (const p of R.pads) {
        if (!p.active) continue;
        const hurt = c.armor < 0.5 * c.maxArmor, want = p.type === 'shield' ? c.shield <= 0 : p.type === (hurt ? 'repair' : 'rocket') && (hurt || c.rockets === 0);
        if (!want || Math.abs((p.y || 0) - (c.y || 0)) > (p.type === 'shield' ? 2.1 : 1) || (p.y > 2.5 && R.vent)) continue;
        const d = Math.hypot(p.x - c.x, p.z - c.z) * (p.type === 'shield' ? 0.6 : 1); if (d < bd) { bd = d; pad = p; }
      }
    }
    // vents warming up: leave the platform by the nearest exit
    if (R.vent && (c.y || 0) > 2.5) {
      for (let k = 0; k < T.vents.length; k++) {
        const vt = T.vents[k];
        if (c.x > vt.x0 - 2 && c.x < vt.x1 + 2 && c.z > vt.z0 - 2 && c.z < vt.z1 + 2) {
          const ex = T.exits[k].slice().sort((a2, b2) => Math.hypot(a2[0] - c.x, a2[1] - c.z) - Math.hypot(b2[0] - c.x, b2[1] - c.z))[0];
          a.route = [ex]; a.ri = 0; pad = null; break;
        }
      }
    }
    if (a.route && a.routeDeck && R.vent && (c.y || 0) < 2.5) a.route = null;
    if (a.route && (pad || (t && (SURV || Math.hypot(t.x - c.x, t.z - c.z) < 25)))) a.route = null;
    if (a.route) {
      const wp = a.route[a.ri];
      if (Math.hypot(wp[0] - c.x, wp[1] - c.z) < 5) { a.ri++; if (a.ri >= a.route.length) a.route = null; }
    }
    if (!a.route && !pad && a.wt <= 0 && !(SURV && t) && Math.random() < 0.5) {
      // start a run over the deck, through the tunnel or over a jump, from the nearest end
      let best = null, bd = Infinity;
      for (const rt of T.routes) { if (rt.deck && R.vent) continue; const d = Math.hypot(rt.pts[0][0] - c.x, rt.pts[0][1] - c.z); if (d < bd) { bd = d; best = rt; } }
      if (best && bd < 60) { a.route = best.pts; a.routeDeck = !!best.deck; a.ri = 0; a.wt = 12; }
    }
    const Z = HILL && R.zone, zd = Z ? Math.hypot(Z.x - c.x, Z.z - c.z) : 0;
    if (Z && !(pad && c.armor < 0.4 * c.maxArmor) && (zd > Z.r - 2 || !t)) {
      // king of the hill: go to the zone, then circle inside it
      a.route = null;
      const ang = R.time * 0.5 + a.seed * 7, rr = zd > Z.r ? 0 : 6;
      dx = Z.x + Math.sin(ang) * rr; dz = Z.z + Math.cos(ang) * rr;
    }
    else if (a.route) { dx = a.route[a.ri][0]; dz = a.route[a.ri][1]; }
    else if (pad) { dx = pad.x; dz = pad.z; }
    else if (t && c.gun.mount === 'fixed' && Math.hypot(t.x - c.x, t.z - c.z) > 9) { dx = t.x + t.vx * 0.3; dz = t.z + t.vz * 0.3; }
    else if (t) {
      const ang = Math.atan2(c.x - t.x, c.z - t.z) + (Math.sin(R.time * 0.4 + a.seed) > 0 ? 0.9 : -0.9);
      const r = 13 + 5 * Math.sin(R.time * 0.3 + a.seed);
      dx = clamp(t.x + Math.sin(ang) * r, -T.W + 6, T.W - 6); dz = clamp(t.z + Math.cos(ang) * r, -T.D + 6, T.D - 6);
    } else {
      if (a.wt <= 0 || Math.hypot(a.wx - c.x, a.wz - c.z) < 8) { a.wt = rnd(3, 6); a.wx = rnd(-T.W + 10, T.W - 10); a.wz = rnd(-T.D + 10, T.D - 10); }
      dx = a.wx; dz = a.wz;
    }
    let desired = Math.atan2(dx - c.x, dz - c.z);
    // obstacle avoidance: probe ahead, turn towards the clearer side
    const look = 7 + Math.max(0, spd) * 0.35;
    if (!a.route && !T.clearLine(c.x, c.z, c.x + Math.sin(c.h) * look, c.z + Math.cos(c.h) * look, c.y || 0)) {
      const l = T.clearLine(c.x, c.z, c.x + Math.sin(c.h + 0.8) * look, c.z + Math.cos(c.h + 0.8) * look, c.y || 0);
      const rr = T.clearLine(c.x, c.z, c.x + Math.sin(c.h - 0.8) * look, c.z + Math.cos(c.h - 0.8) * look, c.y || 0);
      desired = c.h + (l && !rr ? 1.2 : !l && rr ? -1.2 : (Math.sin(a.seed) > 0 ? 1.2 : -1.2));
    }
    let diff = wrapA(desired - c.h);
    if (a.blind > 0) diff += Math.sin(R.time * 3.3 + a.seed) * 0.5;
    const dist = Math.hypot(dx - c.x, dz - c.z);
    c.speedMul = D.speed;
    const targetSpd = C.BASE_MAX * (c.spd || 1) * D.speed * (a.route ? 0.85 : clamp(dist / 30, 0.35, 1)) * (Math.abs(diff) > 1.2 ? 0.5 : 1);
    ctl.steer = clamp(diff * 3, -1, 1);
    ctl.throttle = spd < targetSpd;
    ctl.brake = spd > targetSpd + 6;
    ctl.drift = !a.route && Math.abs(diff) > 1 && spd > 18;
    ctl.turbo = Math.abs(diff) < 0.15 && dist > 40 && c.nitro > 0.5;
    aiGlanceDrive(c, ctl);
    if (a.reverse > 0) {
      a.reverse -= dt; ctl.throttle = false; ctl.brake = true; ctl.turbo = false; ctl.drift = false; ctl.steer = -Math.sign(diff || 1);
    } else if (Math.abs(spd) < 3 && R.phase === 'race') {
      a.stuck += dt; if (a.stuck > 1.1) { a.reverse = 1.0; a.stuck = 0; }
    } else a.stuck = 0;
    if (!armed || R.raceTime < ARM) { c.aimYaw = c.h; c.aimPitch = 0; return ctl; }
    aiCombat(c, dt);
    return ctl;
  }


  // ---------- ball mode ----------
  const BR = C.BALL_R;
  function kickoff() {
    for (const c of R.cars) { placeCar(c); c.kills = c.kills || 0; }
    Object.assign(R.ball, { x: 0, y: BR, z: 0, vx: 0, vy: 0, vz: 0, last: null });
    R.phase = 'countdown'; R.cdT = 3.6; R.cdShown = 0;
    ev({ e: 'kick' });
  }
  function ballStep(dt) {
    const B = R.ball;
    // cars: a capsule around the body hits the ball (the ball is light, the car barely feels it)
    for (const c of R.cars) {
      if (!c.alive) continue;
      const fx = Math.sin(c.h), fz = Math.cos(c.h), cy = c.y || 0;
      const t = clamp((B.x - c.x) * fx + (B.z - c.z) * fz, -CAP_HALF, CAP_HALF);
      const px = c.x + fx * t, pz = c.z + fz * t, py = clamp(B.y, cy + 0.6, cy + 1.1);
      let nx = B.x - px, ny = B.y - py, nz = B.z - pz;
      const d = Math.hypot(nx, ny, nz), rr = BR + 1.0;
      if (d >= rr || d < 1e-4) continue;
      nx /= d; ny /= d; nz /= d;
      B.x += nx * (rr - d); B.y += ny * (rr - d); B.z += nz * (rr - d);
      const vn = (B.vx - c.vx) * nx + (B.vy - (c.vy || 0)) * ny + (B.vz - c.vz) * nz;
      if (vn < 0) {
        // mostly a push along the ground: only a little of the hit goes upwards
        const j = -vn;
        B.vx += nx * j * 1.45; B.vy += Math.min(ny * j * 0.6 + j * 0.04, 9); B.vz += nz * j * 1.45;
        c.vx -= nx * j * 0.12 / (c.mass || 1); c.vz -= nz * j * 0.12 / (c.mass || 1);
        if (j > 4) ev({ e: 'thud', x: r2(B.x), z: r2(B.z), k: r2(Math.min(0.8, j / 40)), c: c.id });
      }
      B.last = c;
    }
    // flight, bounces, rolling
    B.vy -= 28 * dt;
    const f = Math.exp(-0.12 * dt); B.vx *= f; B.vz *= f;
    const sp = Math.hypot(B.vx, B.vy, B.vz); if (sp > 65) { B.vx *= 65 / sp; B.vy *= 65 / sp; B.vz *= 65 / sp; }
    B.x += B.vx * dt; B.y += B.vy * dt; B.z += B.vz * dt;
    if (B.y < BR) { B.y = BR; if (B.vy < -3.5) B.vy *= -0.42; else { B.vy = 0; const g = Math.exp(-0.35 * dt); B.vx *= g; B.vz *= g; } }
    const W = T.W, D = T.D, GW = T.GW, GH = T.GH;
    if (B.z > D - BR) { B.z = D - BR; if (B.vz > 0) B.vz *= -0.8; }
    if (B.z < -D + BR) { B.z = -D + BR; if (B.vz < 0) B.vz *= -0.8; }
    const ax = Math.abs(B.x), sx = Math.sign(B.x) || 1;
    const mouth = Math.abs(B.z) < GW - BR * 0.3 && B.y < GH - BR * 0.3;
    if (ax > W - BR && !(mouth || ax > W)) { B.x = sx * (W - BR); if (B.vx * sx > 0) B.vx *= -0.8; }
    if (ax > W) {
      // inside the goal: net at the back, posts on the sides, crossbar on top
      if (ax > W + T.GD - BR) { B.x = sx * (W + T.GD - BR); if (B.vx * sx > 0) B.vx *= -0.3; }
      if (Math.abs(B.z) > GW - BR) { B.z = Math.sign(B.z) * (GW - BR); B.vz *= -0.3; }
      if (B.y > GH - BR) { B.y = GH - BR; if (B.vy > 0) B.vy *= -0.3; }
    }
    if (B.y > 25) { B.y = 25; if (B.vy > 0) B.vy = 0; }
    // goal: the whole ball is over the line
    if (R.goalT <= 0 && R.phase === 'race' && Math.abs(B.x) > W + BR) {
      const team = B.x > 0 ? 0 : 1;   // team 0 attacks +x
      R.score[team]++;
      const sc = B.last && B.last.team === team ? B.last : null;
      if (sc) sc.kills++;
      R.goalT = 3;
      ev({ e: 'goal', t: team, c: sc ? sc.id : -1, o: B.last && !sc ? B.last.id : -1, s: R.score.slice() });
      ev({ e: 'boom', x: r2(B.x), y: r2(B.y), z: r2(B.z), b: 1.4 });
      if (R.ot) { R.over = true; R.phase = 'done'; ev({ e: 'over' }); }
    }
  }
  function aiBall(c, dt, armed) {
    const a = c.ai, B = R.ball, spd = c.vF, BRr = BR;
    const ctl = { throttle: true, brake: false, steer: 0, drift: false, turbo: false, jump: false };
    const dir = c.team ? -1 : 1, gx = dir * T.W, own = -dir * T.W;
    const dB = Math.hypot(B.x - c.x, B.z - c.z), tl = clamp(dB / 35, 0, 1);
    const bx = B.x + B.vx * tl, bz = B.z + B.vz * tl;
    let rank = 0;
    for (const o of R.cars) if (o !== c && o.team === c.team && o.alive && Math.hypot(B.x - o.x, B.z - o.z) < dB) rank++;
    let ux = gx - bx, uz = -bz * 0.8; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
    let tx, tz, attack = false;
    if (rank === 0) {
      const ahead = (c.x - bx) * ux + (c.z - bz) * uz;   // > 0: we are on the goal side of the ball
      if (ahead < -1.5) { tx = bx - ux * BRr * 0.7; tz = bz - uz * BRr * 0.7; attack = true; }
      else {
        const side = (c.x - bx) * -uz + (c.z - bz) * ux >= 0 ? 1 : -1;
        tx = bx - ux * 11 - uz * side * 9; tz = bz - uz * 11 + ux * side * 9;
      }
    } else if (rank === 1) { tx = (bx + own) / 2; tz = bz * 0.5; }
    else { tx = own + dir * 7; tz = clamp(bz, -T.GW + 2, T.GW - 2); }
    tx = clamp(tx, -T.W + 3, T.W - 3); tz = clamp(tz, -T.D + 3, T.D - 3);
    const dist = Math.hypot(tx - c.x, tz - c.z);
    let diff = wrapA(Math.atan2(tx - c.x, tz - c.z) - c.h);
    // keeper/support waiting on its spot: face the ball
    if (!attack && dist < 4) { diff = wrapA(Math.atan2(B.x - c.x, B.z - c.z) - c.h); ctl.throttle = false; ctl.brake = spd > 3; }
    else {
      const targetSpd = C.BASE_MAX * (c.spd || 1) * D.speed * (attack ? 1 : clamp(dist / 25, 0.3, 1)) * (Math.abs(diff) > 1.3 ? 0.55 : 1);
      ctl.throttle = spd < targetSpd; ctl.brake = spd > targetSpd + 6;
      ctl.turbo = Math.abs(diff) < 0.15 && c.nitro > 0.3 && (attack || dist > 30);
    }
    ctl.steer = clamp(diff * 3, -1, 1);
    ctl.drift = Math.abs(diff) > 1.2 && spd > 16;
    if (attack && B.y > 3 && dB < 8 && Math.abs(diff) < 0.4) ctl.jump = true;
    if (a.reverse > 0) {
      a.reverse -= dt; ctl.throttle = false; ctl.brake = true; ctl.turbo = false; ctl.drift = false; ctl.jump = false; ctl.steer = -Math.sign(diff || 1);
    } else if (Math.abs(spd) < 3 && R.phase === 'race' && ctl.throttle) {
      a.stuck += dt; if (a.stuck > 1.1) { a.reverse = 0.9; a.stuck = 0; }
    } else a.stuck = 0;
    // shots push the ball: fire when that sends it towards the enemy goal
    c.aimYaw = Math.atan2(B.x - c.x, B.z - c.z);
    c.aimPitch = Math.atan2(B.y - ((c.y || 0) + C.GUN_Y), Math.max(dB, 1));
    if (armed) {
      const vx = (B.x - c.x) / (dB || 1), vz = (B.z - c.z) / (dB || 1), good = vx * ux + vz * uz > 0.55;
      a.trigger -= dt;
      if (a.trigger <= 0) a.trigger = c.heat > 0.7 ? rnd(0.8, 1.6) : rnd(-1.2, -0.4);
      if (good && a.trigger < 0 && c.heat < 0.82 && dB < gunReach(c.gun) && Math.abs(wrapA(c.turretYaw - c.aimYaw)) < 0.15) fireGun(c, 1);
      if (good && c.rockets > 0 && c.rocketCd <= 0 && dB < 40 && Math.abs(wrapA(c.aimYaw - c.h)) < 0.08 && Math.random() < dt * 0.8 * D.aggr) fireRocket(c);
    }
    return ctl;
  }

  // a gun fixed on the bonnet nudges onto a car right in front (±8°, 75 m)
  function fixedAssist(c) {
    let best = 0, bd = 75;
    for (const o of R.cars) {
      if (o === c || !o.alive) continue;
      const d = Math.hypot(o.x - c.x, o.z - c.z), a = wrapA(Math.atan2(o.x - c.x, o.z - c.z) - c.h);
      if (d < bd && Math.abs(a) < FIXED_ARC) { bd = d; best = a; }
    }
    return best;
  }
  // ---------- projectiles of the new weapons: grenades, sticky bombs, harpoons, EMP, vortex, flash ----------
  const hitCar = (q, r) => { for (const o of R.cars) { if (o === q.owner && q.age < 0.4 || !o.alive) continue; if ((o.x - q.x) ** 2 + (o.z - q.z) ** 2 < r && q.y > (o.y || 0) - 0.3 && q.y < (o.y || 0) + 2.6) return o; } return null; };
  function empBurst(q) {
    const k = q.k;
    for (const o of R.cars) {
      if (o === q.owner || !o.alive) continue;
      const d = Math.hypot(o.x - q.x, o.z - q.z, (o.y || 0) + 1 - q.y);
      if (d > k.radius) continue;
      o.stunT = Math.max(o.stunT, k.stun * (1 - 0.5 * d / k.radius) * ((o.tr && o.tr.resist) || 1)); o.shield = 0; o.shieldT = 0; o.turboOn = false;
      R.dk = 'sec'; damage(o, k.dmg, q.owner);
      ev({ e: 'stun', c: o.id });
    }
    ev({ e: 'emp', x: r2(q.x), y: r2(q.y), z: r2(q.z), r: k.radius });
  }
  function flashBurst(q) {
    for (const o of R.cars) {
      if (o === q.owner || !o.alive) continue;
      const dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz);
      if (d > 34 || Math.abs(q.y - (o.y || 0)) > 6) continue;
      const facing = (dx * Math.sin(o.h) + dz * Math.cos(o.h)) / (d || 1);
      if (facing < 0.1 && d > 6) continue;
      const t = 2.5 * clamp(1.15 - d / 34, 0.3, 1);
      o.blindT = Math.max(o.blindT, t * ((o.tr && o.tr.resist) || 1));
      if (!o.human) o.ai.blind = Math.max(o.ai.blind, t);
    }
    ev({ e: 'flash', x: r2(q.x), y: r2(q.y), z: r2(q.z) });
  }
  // ground under a projectile (0 off relief tracks); flat-flying ones follow the slopes at their height
  const FLOOR = q => T.H ? T.floor(q) : 0;
  function hug(q, hov, dt) { if (T.H && hov !== undefined) q.y += clamp(FLOOR(q) + hov - q.y, -16 * dt, 16 * dt); }
  function stepProj(dt) {
    for (let i = R.proj.length - 1; i >= 0; i--) {
      const q = R.proj[i];
      q.age += dt; q.life -= dt;
      let done = false;
      if (q.type === 'gren') {
        q.vy -= GREN_G * dt;
        const ox = q.x, oz = q.z;
        q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        const fl = FLOOR(q), landed = q.y < fl + 0.25 && q.vy < 0;   // impact fuse: it goes off where it lands
        if (landed) q.y = fl + 0.25;
        if (T.blocked(q, q.y)) { q.x = ox; q.z = oz; q.vx *= -0.5; q.vz *= -0.5; }
        const o = hitCar(q, 7);
        if (o || landed || q.life <= 0) { R.dk = 'prim'; explode(q.x, q.z, q.owner, q.dmg, q.radius, o, q.y - 0.5, true); done = true; }
      } else if (q.type === 'sticky') {
        if (q.on) {   // stuck on a car: ride with it
          if (q.on.alive) { q.x = q.on.x + q.ox; q.z = q.on.z + q.oz; q.y = (q.on.y || 0) + 1.3; }
          if (q.fuse !== undefined && (q.fuse -= dt) <= 0) { R.dk = 'sec'; explode(q.x, q.z, q.owner, q.k.dmg * q.owner.sdmg, q.k.radius, q.on.alive ? q.on : null, q.y - 1); done = true; }
        } else if (q.ground) { if ((q.fuse -= dt) <= 0) { R.dk = 'sec'; explode(q.x, q.z, q.owner, q.k.dmg * q.owner.sdmg, q.k.radius, null, q.y); done = true; } }
        else {
          q.vy -= 6 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
          const o = hitCar(q, 4.4);
          if (o) { q.on = o; q.ox = (q.x - o.x) * 0.5; q.oz = (q.z - o.z) * 0.5; q.fuse = q.k.fuse; ev({ e: 'stuck', c: o.id, by: q.owner.id }); }
          else if (q.y < FLOOR(q) + 0.2 || T.blocked(q, q.y) || q.life <= 0) { q.ground = true; q.y = Math.max(FLOOR(q) + 0.2, q.y); q.fuse = q.k.fuse; }
        }
      } else if (q.type === 'harpoon') {
        q.x += q.vx * dt; q.z += q.vz * dt; hug(q, q.hov, dt);
        const o = hitCar(q, 4.4);
        if (o) {
          R.dk = 'sec'; damage(o, q.k.dmg, q.owner);
          if (q.owner.alive) { q.owner.teth = { b: o, t: q.k.tether, len: Math.max(6, Math.hypot(o.x - q.owner.x, o.z - q.owner.z) * 0.5) }; ev({ e: 'hook', c: q.owner.id, t: o.id }); }
          done = true;
        } else if (q.life <= 0 || T.blocked(q, q.y)) done = true;
      } else if (q.type === 'emp') {
        q.x += q.vx * dt; q.z += q.vz * dt; hug(q, q.hov, dt);
        if (hitCar(q, 5) || q.life <= 0 || T.blocked(q, q.y)) { empBurst(q); done = true; }
      } else if (q.type === 'vortex') {
        if (!q.deployed) {
          q.x += q.vx * dt; q.z += q.vz * dt; hug(q, q.hov, dt);
          if (hitCar(q, 5) || q.life <= 0 || T.blocked(q, q.y)) { if (T.blocked(q, q.y)) { q.x -= q.vx * dt * 2; q.z -= q.vz * dt * 2; } q.deployed = true; q.life = 3.5; ev({ e: 'vortex', x: r2(q.x), y: r2(q.y), z: r2(q.z) }); }
        } else {
          const k = q.k;
          for (const o of R.cars) {
            if (o === q.owner || !o.alive) continue;
            const dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz);
            if (d > k.radius || d < 0.5 || Math.abs((o.y || 0) - (q.y - 1.5)) > 4) continue;
            const a = k.pull * (1 - d / k.radius) * (0.5 + 0.5 / (o.mass || 1));
            o.vx += dx / d * a * dt; o.vz += dz / d * a * dt;
            if (d < 5) { R.dk = 'sec'; damage(o, 14 * dt, q.owner); }
          }
          for (const r of R.rockets) { const dx = q.x - r.x, dz = q.z - r.z, d = Math.hypot(dx, dz); if (d < k.radius && d > 0.5) { r.vx += dx / d * 40 * dt; r.vz += dz / d * 40 * dt; r.h = Math.atan2(r.vx, r.vz); } }
          if (q.life <= 0) { R.dk = 'sec'; explode(q.x, q.z, q.owner, k.dmg * q.owner.sdmg, 8, null, q.y - 1.5); done = true; }
        }
      } else if (q.type === 'flash') {
        q.vy -= 18 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        const fl = FLOOR(q); if (q.y < fl + 0.3) { q.y = fl + 0.3; q.vy = Math.abs(q.vy) * 0.3; }
        if (q.life <= 0) { flashBurst(q); done = true; }
      }
      if (done) R.proj.splice(i, 1);
    }
  }
  // lasting effects on cars: EMP stun, napalm burn, flash blindness, harpoon cable
  function stepEffects(dt) {
    for (const c of R.cars) {
      if (c.stunT > 0) c.stunT -= dt;
      if (c.blindT > 0) c.blindT -= dt;
      if (c.beamT > 0) { c.beamT -= dt; if (c.beamT <= 0) c.beamL = 0; }
      if (c.burnT > 0) { c.burnT -= dt; if (c.alive) { R.dk = 'prim'; damage(c, (c.burnBy && c.burnBy.gun.burn || 6) * dt, c.burnBy); } }
      const th = c.teth;
      if (th) {
        const o = th.b; th.t -= dt;
        const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz);
        if (th.t <= 0 || !c.alive || !o.alive || d > 90) { c.teth = null; continue; }
        if (d > th.len) {
          // a stretched cable: the heavier car wins the tug of war
          const ma = c.mass || 1, mb = o.mass || 1, f = Math.min(60, (d - th.len) * 9) * dt, nx = dx / d, nz = dz / d;
          o.vx -= nx * f * 2 * ma / (ma + mb); o.vz -= nz * f * 2 * ma / (ma + mb);
          c.vx += nx * f * 2 * mb / (ma + mb); c.vz += nz * f * 2 * mb / (ma + mb);
        }
      }
    }
  }
  // ---------- main step ----------
  function step(dt, inputs) {
    record();
    R.tick++;
    R.time += dt;
    if (R.phase === 'countdown') {
      R.cdT -= dt;
      const n = Math.ceil(R.cdT - 0.6);
      if (n !== R.cdShown && n >= 1 && n <= 3) { R.cdShown = n; ev({ e: 'cd', n }); }
      if (R.cdT <= 0.6) { R.phase = 'race'; ev({ e: 'cd', n: 0 }); }
    } else if (R.phase === 'race') {
      const was = R.raceTime < ARM;
      if (!(R.goalT > 0)) R.raceTime += dt;
      if (was && R.raceTime >= ARM) ev({ e: 'armed' });
    }
    const armed = R.phase === 'race';
    for (const c of R.cars) {
      c.fireCd -= dt; c.rocketCd -= dt; c.lastShot += dt;
      // the gun always sheds a little heat, even while firing, and cools fast once you let go
      if (c.overheat > 0) { c.overheat -= dt; c.heat = Math.max(0, c.overheat / C.OVERHEAT); if (c.overheat <= 0) c.heat = 0.15; }
      else c.heat = Math.max(0, c.heat - dt * (0.12 + (c.lastShot > 0.35 ? 0.7 : 0)));
      let ctl;
      if (R.phase === 'countdown') ctl = NOCTL;
      else if (c.human && !c.finished) {
        const inp = (inputs && inputs[c.id]) || {};
        ctl = { throttle: !!inp.th, brake: !!inp.br, steer: clamp(+inp.st || 0, -1, 1), drift: !!inp.dr, turbo: !!inp.tu, jump: !!inp.ju };
        if (typeof inp.ay === 'number' && isFinite(inp.ay)) c.aimYaw = inp.ay;
        if (typeof inp.ap === 'number' && isFinite(inp.ap)) c.aimPitch = inp.ap;
        if (TRAIN) trainKit(c, inp.wp);
        if (c.alive && R.raceTime >= ARM) {
          if (inp.fi) fireGun(c, 1, typeof inp.vt === 'number' && isFinite(inp.vt) ? clamp(R.tick - inp.vt, 0, MAX_REW) : 0);
          if (inp.rk) fireRocket(c, inp.lk);
          if (inp.re) useRear(c);
        }
      } else { D = c.aiD || D0; ctl = (BALL ? aiBall : ARENA_MODE ? aiArena : aiControl)(c, dt, armed && c.alive && !TRAIN); D = D0; if (TRAIN) { ctl.turbo = false; ctl.throttle = ctl.throttle && c.vF < 15; } }
      const rate = c.gun.turn * (c.human ? 1 : D.turret);
      const arc = gunArc(c.gun), aim = c.gun.mount === 'fixed' ? c.h + fixedAssist(c) : c.aimYaw;
      const relT = clamp(wrapA(aim - c.h), -arc, arc), relC = clamp(wrapA(c.turretYaw - c.h), -arc, arc);
      c.turretYaw = wrapA(c.h + relC + clamp(arc >= PI ? wrapA(relT - relC) : relT - relC, -rate * dt, rate * dt));
      c.turretPitch += clamp(clamp(c.aimPitch, C.PITCH_MIN, C.PITCH_MAX) - c.turretPitch, -1.6 * dt, 1.6 * dt);
      stepCar(c, c.alive ? ctl : NOCTL, dt);
      // semi-open circuit: into the water, or down the ravine
      if (c.alive && c.hazard && (c.hazard === 'water' || (c.y || 0) < -6)) { ev({ e: c.hazard === 'water' ? 'splash' : 'fall', x: r2(c.x), z: r2(c.z), c: c.id }); kill(c, null); }
    }
    carCollisions();
    driveBonuses(dt);
    if (GATES.length) gatesStep(dt);
    if (STRIPS.length) stripsStep();
    if (TRAPS.length) trapsStep(dt);
    if (BOUNTY && R.phase === 'race') {
      // the target: the clear leader (30 points and 10 ahead of the next); it stays on them while they lead
      if (R.btyCd > 0) R.btyCd -= dt;
      let a = null, b = null; for (const c of R.cars) { const v = score(c); if (!a || v > a.v) { b = a; a = { c, v }; } else if (!b || v > b.v) b = { c, v }; }
      const cur = R.bty >= 0 ? R.cars[R.bty] : null;
      let nb = cur && a && a.c === cur ? R.bty : -1;
      if (nb < 0 && !(R.btyCd > 0) && a && a.v >= 30 && a.v - (b ? b.v : 0) >= 10) nb = a.c.id;
      if (nb !== R.bty) { R.bty = nb; if (nb >= 0) ev({ e: 'bty', c: nb }); }
    }
    if (BALL && R.phase !== 'countdown') ballStep(dt);
    if (BALL && R.goalT > 0 && (R.goalT -= dt) <= 0 && !R.over) kickoff();
    for (const b of R.barrels) {
      if (!b.alive) { if ((b.t -= dt) <= 0 && R.cars.every(c => Math.hypot(c.x - b.x, c.z - b.z) > 4)) { b.alive = true; b.hp = 20; b.by = null; } continue; }
      for (const c of R.cars) {
        const dx = c.x - b.x, dz = c.z - b.z, d = Math.hypot(dx, dz);
        if (d >= 2.4 || d < 1e-4 || Math.abs((c.y || 0) - b.y) > 1.5) continue;
        const nx = dx / d, nz = dz / d; c.x += nx * (2.4 - d); c.z += nz * (2.4 - d);
        const vn = -(c.vx * nx + c.vz * nz);
        if (vn > 0) { c.vx += nx * vn * 1.2; c.vz += nz * vn * 1.2; if (vn > 12) hitBarrel(b, 25, c); }
      }
    }

    // bullets
    for (let i = R.bullets.length - 1; i >= 0; i--) {
      const b = R.bullets[i];
      const ox = b.x, oy = b.y, oz = b.z;
      if (b.fire) { const f = Math.exp(-2.2 * dt); b.vx *= f; b.vz *= f; b.vy = b.vy * f + 3 * dt; }
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.life -= dt;
      let hit = b.life <= 0, spark = false, hc = null;
      // targets as the shooter saw them (see lag compensation above)
      const past = b.rew > 0.01 ? pastAt(R.tick - b.rew) : null;
      if (!hit) {
        const sx = b.x - ox, sy = b.y - oy, sz = b.z - oz, sl = sx * sx + sz * sz;
        for (let j = 0; j < R.cars.length; j++) {
          const c = R.cars[j];
          if (c === b.owner) continue;
          let cx = c.x, cy = c.y || 0, cz = c.z, gap = 0;
          if (past) {
            const p = past[0][j], d = Math.hypot(p[0] - cx, p[2] - cz);
            if (d < 12) { cx = p[0]; cy = p[1]; cz = p[2]; gap = d; }   // 12 m+: it respawned meanwhile, use now
          }
          const t = clamp(((cx - ox) * sx + (cz - oz) * sz) / (sl || 1), 0, 1);
          const qx = ox + sx * t - cx, qz = oz + sz * t - cz, qy = oy + sy * t;
          const ry = qy - cy;
          if (qx * qx + qz * qz < (b.fire ? 4.4 : 2.7) && ry > (b.fire ? -0.4 : 0.1) && ry < 2.5) {
            if (b.fire && !BALL) { c.burnT = b.fire.burnT; c.burnBy = b.owner; }
            if (BALL) { const k = b.dmg * 0.2 / (c.mass || 1) / (Math.hypot(b.vx, b.vz) || 1); c.vx += b.vx * k; c.vz += b.vz * k; }
            R.dk = 'prim'; damage(c, b.dmg * clamp(1 - 0.5 * (gap - REW_FULL) / (REW_HALF - REW_FULL), 0.5, 1), b.owner, b.x, b.z); hit = spark = true; hc = [c.id, qx, qy - cy, qz]; b.x = cx + qx; b.y = qy; b.z = cz + qz; break; }
        }
      }
      if (!hit && BALL) {
        // shots push the ball
        const BB = R.ball, B = past && past[1] ? { x: past[1][0], y: past[1][1], z: past[1][2] } : BB, sx = b.x - ox, sy = b.y - oy, sz = b.z - oz, sl = sx * sx + sy * sy + sz * sz || 1;
        const t = clamp(((B.x - ox) * sx + (B.y - oy) * sy + (B.z - oz) * sz) / sl, 0, 1);
        if ((ox + sx * t - B.x) ** 2 + (oy + sy * t - B.y) ** 2 + (oz + sz * t - B.z) ** 2 < C.BALL_R * C.BALL_R) {
          const k = b.dmg * 0.9 / (Math.hypot(b.vx, b.vy, b.vz) || 1);
          BB.vx += b.vx * k; BB.vz += b.vz * k; BB.vy += b.dmg * 0.03; BB.last = b.owner;
          hit = spark = true; b.x = ox + sx * t; b.y = oy + sy * t; b.z = oz + sz * t;
        }
      }
      if (!hit && b.y < 0.05) { hit = spark = true; b.y = 0.05; }
      if (!hit) for (const br of R.barrels) {
        if (br.alive && b.y > br.y && b.y < br.y + 1.4 && (b.x - br.x) ** 2 + (b.z - br.z) ** 2 < 0.8) { hitBarrel(br, b.dmg, b.owner); hit = spark = true; break; }
      }
      if (!hit && GATES.length) { const g = T.gateAt(b.x, b.z, b.y, 0.8); if (g) { hitGate(g, b.dmg, b.owner); hit = spark = true; } }
      if (!hit && T.blocked(b, b.y)) hit = spark = true;
      if (hit) {
        R.bullets.splice(i, 1);
        const e = { e: 'bh', id: b.id, x: r2(b.x), y: r2(b.y), z: r2(b.z), s: spark ? 1 : 0 };
        // a car hit: the impact is drawn on that car as each screen shows it, so the target sees it too
        if (hc) { e.c = hc[0]; e.dx = r2(hc[1]); e.dy = r2(hc[2]); e.dz = r2(hc[3]); }
        ev(e);
      }
    }
    // rockets
    for (let i = R.rockets.length - 1; i >= 0; i--) {
      const r = R.rockets[i];
      if (r.target) {
        const t = r.target;
        if (!t.alive) r.target = null;
        else {
          const want = wrapA(Math.atan2(t.x - r.x, t.z - r.z) - r.h);
          if (Math.abs(want) > 1.7) r.target = null;      // overshot: the lock is lost
          else {
            r.h = wrapA(r.h + clamp(want, -r.turn * dt, r.turn * dt));
            const sp = Math.hypot(r.vx, r.vz); r.vx = Math.sin(r.h) * sp; r.vz = Math.cos(r.h) * sp;
            r.y += clamp((t.y || 0) + 1.2 - r.y, -3 * dt, 3 * dt);
          }
        }
      }
      r.x += r.vx * dt; r.z += r.vz * dt; r.life -= dt;
      if (!r.target) hug(r, 1.5, dt);
      let boom = r.life <= 0, direct = null;
      for (const c of R.cars) { if (c === r.owner) continue; if ((c.x - r.x) ** 2 + (c.z - r.z) ** 2 < 4.4 && Math.abs((c.y || 0) + 1 - r.y) < 1.8) { boom = true; direct = c; break; } }
      if (!boom) for (const br of R.barrels) if (br.alive && Math.abs(br.y + 0.7 - r.y) < 1.2 && (r.x - br.x) ** 2 + (r.z - br.z) ** 2 < 1.5) { boom = true; break; }
      if (!boom && BALL && (R.ball.x - r.x) ** 2 + (R.ball.z - r.z) ** 2 + (R.ball.y - r.y) ** 2 < (C.BALL_R + 0.8) ** 2) boom = true;
      if (!boom && T.blocked(r, r.y)) boom = true;
      if (boom) { R.rockets.splice(i, 1); R.dk = 'sec'; explode(r.x, r.z, r.owner, r.dmg, r.radius, direct, r.y - 1, r.mini); }
    }
    stepProj(dt);
    stepEffects(dt);
    // mines
    for (let i = R.mines.length - 1; i >= 0; i--) {
      const m = R.mines[i];
      m.arm -= dt; m.life -= dt;
      let boom = m.life <= 0;
      if (m.arm <= 0 && !boom) for (const c of R.cars) { if ((c.x - m.x) ** 2 + (c.z - m.z) ** 2 < 5.8 && Math.abs((c.y || 0) - m.y) < 1.5) { boom = true; break; } }
      if (boom) { R.mines.splice(i, 1); R.dk = 'mine'; explode(m.x, m.z, m.owner, 30, 5.5, null, m.y); }
    }
    // oil
    for (let i = R.slicks.length - 1; i >= 0; i--) {
      const s = R.slicks[i];
      s.life -= dt; s.safe -= dt;
      if (s.life <= 0) { R.slicks.splice(i, 1); continue; }
      for (const c of R.cars) {
        if (!c.alive || (c === s.owner && s.safe > 0)) continue;
        if ((c.x - s.x) ** 2 + (c.z - s.z) ** 2 < 13 && Math.abs((c.y || 0) - s.y) < 1.5 && !c.air) {
          const rs = (c.tr && c.tr.resist) || 1;
          if (c.oil <= 0) { c.oilSpin = (Math.random() < 0.5 ? -1 : 1) * rnd(1.6, 2.6) * rs; ev({ e: 'oil', c: c.id }); }
          c.oil = 0.9 * rs;
        }
      }
    }
    // smoke screens (visuals are drawn by clients from smokeT)
    for (const c of R.cars) {
      if (c.smokeT > 0 && c.alive) {
        c.smokeT -= dt; c.smokeEmit -= dt;
        if (c.smokeEmit <= 0) { c.smokeEmit = 0.06; R.puffs.push({ x: c.x - Math.sin(c.h) * 3, z: c.z - Math.cos(c.h) * 3, life: 4.5, owner: c }); }
      } else if (c.smokeT > 0) c.smokeT = 0;
    }
    for (let i = R.puffs.length - 1; i >= 0; i--) { R.puffs[i].life -= dt; if (R.puffs[i].life <= 0) R.puffs.splice(i, 1); }
    for (const c of R.cars) {
      if (c.human || !c.alive) continue;
      for (const p of R.puffs) { if (p.owner !== c && p.life > 0.6 && (c.x - p.x) ** 2 + (c.z - p.z) ** 2 < 55) { c.ai.blind = 1.4; break; } }
    }
    // pads
    for (const p of R.pads) {
      if (!p.active) { p.t -= dt; if (p.t <= 0) p.active = true; continue; }
      for (const c of R.cars) {
        if (!c.alive || c.finished) continue;
        if ((c.x - p.x) ** 2 + (c.z - p.z) ** 2 < 7 && Math.abs((c.y || 0) - (p.y || 0)) < 1.5) {
          if (pickup(c, p)) { p.active = false; p.t = p.type === 'shield' ? 25 : 8; break; }
          // tell a human why the pad stayed (once every 2 s)
          if (c.human && (p.type === 'rocket' || p.type === 'item') && !(c.fullT > R.time)) { c.fullT = R.time + 2; ev({ e: 'full', c: c.id, w: p.type === 'rocket' ? 'rocket' : 'rear' }); }
        }
      }
    }
    // arena vents: warning at 15 s of each 20 s cycle, fire from 17 s
    if (ARENA_MODE && T.vents.length && R.phase === 'race') {
      const t = R.raceTime % 20, v = t < 15 ? 0 : t < 17 ? 1 : 2;
      if (v !== R.vent) { R.vent = v; ev({ e: 'vent', p: v }); }
      if (v === 2) for (const c of R.cars) {
        if (!c.alive || (c.y || 0) < T.vents[0].y - 0.4) continue;
        for (const vt of T.vents) if (c.x > vt.x0 && c.x < vt.x1 && c.z > vt.z0 && c.z < vt.z1) { damage(c, 22 * dt, null); break; }
      }
    }
    // shields fade after 15 s
    for (const c of R.cars) if (c.shieldT > 0) { c.shieldT -= dt; if (c.shieldT <= 0) c.shield = 0; }
    // respawn & invulnerability
    for (const c of R.cars) {
      if (!c.alive && c.respawnT > 0) { c.respawnT -= dt; if (c.respawnT <= 0) respawn(c); }
      if (c.invuln > 0) c.invuln -= dt;
      if (c.wreckT > 0) c.wreckT -= dt;
    }
    // arena: time limit or kill target
    if (ARENA_MODE && R.phase === 'race' && !R.over && !(R.goalT > 0)) {
      const left = R.timeLimit - R.raceTime;
      if (left <= 30 && R.warned < 1 && !SURV && !TRAIN) { R.warned = 1; ev({ e: 'left', s: 30 }); }
      if (left <= 10 && R.warned < 2 && !SURV && !TRAIN) { R.warned = 2; ev({ e: 'left', s: 10 }); }
      if (BALL) {
        if (left <= 0 && R.score[0] !== R.score[1]) { R.over = true; R.phase = 'done'; ev({ e: 'over' }); }
        else if (left <= 0 && !R.ot) { R.ot = true; ev({ e: 'ot' }); }
      } else if (SURV) {
        survStep(dt);
      } else {
        const top = R.cars.reduce((m, c) => Math.max(m, score(c)), -1e9);
        if (HILL) hillStep(dt);
        if (left <= 0 || (!TRAIN && top >= (HILL ? C.HILL_PTS : C.ARENA_PTS))) { R.over = true; R.phase = 'done'; ev({ e: 'over' }); }
      }
    }
    if (!ARENA_MODE && R.phase === 'race' && !R.over) { if (ELIM) elimStep(); if (EVENTS) eventStep(dt); }
    // laps & finish
    if (!ARENA_MODE && R.phase === 'race') {
      for (const c of R.cars) {
        if (c.finished || c.out) continue;
        if (c.cutLost > 20) { ev({ e: 'cut', c: c.id, m: Math.round(c.cutLost * sampleLen(T)) }); c.cutLost = 0; }
        if (!ELIM && c.progress >= T.laps * N) {
          c.finished = true; c.finishTime = R.raceTime;
          ev({ e: 'fin', c: c.id });
        } else {
          const lap = Math.floor(c.progress / N) + 1;
          if (lap > c.lap && c.lap > 0 && lap > 1) { ev({ e: 'lap', c: c.id, lap }); zoneFix(c); }
          c.lap = Math.max(c.lap, lap);
        }
      }
    }
  }

  /* ---- king of the hill ---- */
  const zoneSpots = ARENA_MODE ? [[0, 0]].concat(T.spawns.filter((sp, i) => i % 2 === 0)) : [];
  function hillStep(dt) {
    if (!R.zone) { R.zone = { x: 0, z: 0, r: C.HILL_R, t: C.HILL_MOVE, own: -1, i: 0, warned: false }; ev({ e: 'zone', x: 0, z: 0 }); }
    const Z = R.zone;
    Z.t -= dt;
    if (Z.t <= 5 && !Z.warned) { Z.warned = true; ev({ e: 'zonewarn' }); }
    if (Z.t <= 0) {
      let i = Z.i; while (i === Z.i && zoneSpots.length > 1) i = Math.floor(Math.random() * zoneSpots.length);
      Object.assign(Z, { i, x: zoneSpots[i][0], z: zoneSpots[i][1], t: C.HILL_MOVE, warned: false });
      ev({ e: 'zone', x: Z.x, z: Z.z });
    }
    const inZ = R.cars.filter(c => c.alive && Math.hypot(c.x - Z.x, c.z - Z.z) < Z.r);
    const own = inZ.length === 1 ? inZ[0].id : inZ.length ? -2 : -1;
    if (own !== Z.own && own >= 0) ev({ e: 'zoneown', c: own });
    Z.own = own;
    if (own >= 0) inZ[0].hillT = (inZ[0].hillT || 0) + dt;
  }
  /* ---- survival ---- */
  function survStep(dt) {
    const humans = R.cars.filter(c => c.side === 0), foes = R.cars.filter(c => c.side === 1);
    if (humans.length && humans.every(c => c.out && !c.alive)) { R.score[0] = R.wave; R.over = true; R.phase = 'done'; ev({ e: 'over' }); return; }
    if (R.waveT > 0) {
      R.waveT -= dt;
      if (R.waveT <= 0) {
        R.wave++; R.score[0] = R.wave;
        const n = Math.min(foes.length, R.wave + 1), tough = 1 + 0.12 * (R.wave - 1);
        foes.forEach((c, k) => {
          if (k >= n) { Object.assign(c, { res: true, y: -60, wreckT: 0 }); return; }
          c.res = false; c.maxArmor = Math.round(c.baseArmor * tough); c.respawnT = 0;
          respawn(c); c.invuln = 1;
        });
        ev({ e: 'swave', n: R.wave, k: n });
      }
      return;
    }
    if (R.wave > 0 && foes.every(c => !c.alive)) {
      R.lives = Math.min(9, R.lives + 1); R.waveT = C.SURV_BREAK;
      for (const h of humans) {
        if (h.alive) { h.armor = h.maxArmor; h.rockets = Math.max(h.rockets, Math.max(1, ammoStart(h.rkt) + h.ammoB)); }
        else if (h.out) { h.out = false; h.respawnT = 1; }     // a cleared wave brings the fallen back
      }
      ev({ e: 'cleared', n: R.wave, lives: R.lives });
    }
  }
  /* ---- elimination race ---- */
  function elimLast() {
    let last = null;
    for (const c of R.cars) if (!c.out && !c.finished && (!last || c.progress < last.progress)) last = c;
    return last;
  }
  function elimStep() {
    const left = R.cars.filter(c => !c.out && !c.finished), hs = R.cars.filter(c => c.human);
    // every player is out: settle the rest of the field at once, in race order
    if (hs.length && hs.every(c => c.out) && left.length > 1) { R.elimNext = R.raceTime; elimOut(); return; }
    if (left.length === 1 && !R.cars.some(c => c.finished && !c.out)) {
      const w = left[0]; w.finished = true; w.finishTime = R.raceTime; ev({ e: 'fin', c: w.id }); return;
    }
    if (R.raceTime < R.elimNext || left.length < 2) return;
    R.elimNext += C.ELIM_T;
    elimOut();
  }
  function elimOut() {
    const left = R.cars.filter(c => !c.out && !c.finished), c = elimLast();
    c.out = true; c.finished = true; c.elimOrder = ++R.elimN; c.finishTime = 0;
    c.armor = 0; c.alive = false; c.respawnT = 9999; c.wreckT = C.RESPAWN_DELAY; c.turboOn = false;
    ev({ e: 'boom', x: r2(c.x), y: r2(c.y || 0), z: r2(c.z), b: 1.25 });
    ev({ e: 'elim', c: c.id, n: left.length - 1 });
  }
  /* ---- race events: rain, a burning stretch of track, a supply crate ---- */
  function leadIdx() { let b = null; for (const c of R.cars) if (!c.out && (!b || c.progress > b.progress)) b = c; return b ? ((Math.round(b.progress) % N) + N) % N : 0; }
  function eventStep(dt) {
    const X = R.rx;
    if (X) {
      X.t -= dt;
      if (X.k === 2) {
        for (const c of R.cars) {
          if (!c.alive || c.finished || c.air) continue;
          const d = ((c.idx - X.a) % N + N) % N;
          if (d < X.b - X.a + (X.b < X.a ? N : 0) && Math.abs(T.lateral(c.x, c.z, c.idx)) < C.HALF_W) damage(c, C.FIRE_DPS * dt, null);
        }
      } else if (X.k === 3) {
        const cx = T.PX[X.a], cz = T.PZ[X.a];
        for (const c of R.cars) if (c.alive && !c.finished && Math.hypot(c.x - cx, c.z - cz) < 4.5 && Math.abs((c.y || 0) - (T.H ? T.H[X.a] : 0)) < 3) {
          c.rockets = Math.max(c.rockets, ammoMax(c.rkt) + c.ammoB); c.shield = 50; c.shieldT = 15; c.armor = c.maxArmor;
          ev({ e: 'crate', c: c.id }); X.t = 0; break;
        }
      }
      if (X.t <= 0) {
        if (X.k === 1) for (const c of R.cars) c.gripK = c.baseGrip;
        ev({ e: 'rxend', k: X.k }); R.rx = null; R.rxNext = R.raceTime + 25 + Math.random() * 25;
      }
      return;
    }
    if (R.raceTime < R.rxNext) return;
    const kinds = ['rain', 'fire', 'crate'].filter(k => k !== R.rxLast), k = kinds[Math.floor(Math.random() * kinds.length)];
    R.rxLast = k;
    const li = leadIdx();
    if (k === 'rain') { R.rx = { k: 1, a: 0, b: 0, t: C.EV_RAIN }; for (const c of R.cars) c.gripK = c.baseGrip * C.RAIN_GRIP; }
    else if (k === 'fire') { const a = (li + 140) % N; R.rx = { k: 2, a, b: (a + 45) % N, t: C.EV_FIRE }; }
    else R.rx = { k: 3, a: (li + 200) % N, b: 0, t: C.EV_CRATE };
    ev({ e: 'rx', k: R.rx.k, a: R.rx.a });
  }

  function ranking() {
    if (BALL) { const win = R.score[0] === R.score[1] ? -1 : R.score[0] > R.score[1] ? 0 : 1; return R.cars.slice().sort((a, b) => (b.team === win) - (a.team === win) || b.kills - a.kills || a.id - b.id); }
    if (SURV) return R.cars.slice().sort((a, b) => (b.side === 0) - (a.side === 0) || score(b) - score(a) || a.deaths - b.deaths || a.id - b.id);
    if (ARENA_MODE) return R.cars.slice().sort((a, b) => score(b) - score(a) || a.deaths - b.deaths || a.id - b.id);
    return R.cars.slice().sort((a, b) => {
      if (!!a.out !== !!b.out) return a.out ? 1 : -1;
      if (a.out) return b.elimOrder - a.elimOrder;
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished) return a.finishTime - b.finishTime;
      return b.progress - a.progress;
    });
  }

  function snapshot() {
    const out = {
      t: 's', tk: R.tick, ph: R.phase, rt: r2(R.raceTime), md: R.mode, vt: R.vent, tl: R.timeLimit, bt: BOUNTY ? R.bty : -1, gr: GATES.some(g => g.alive && g.rise < 1) ? GATES.map(g => g.alive ? Math.floor(g.rise * 9) : 0).join('') : undefined, gb: GATES.length ? GATES.map(g => g.alive ? 1 : 0).join('') : undefined, tp: TRAPS.length ? TRAPS.map(p => p.st).join('') : undefined, zd: MECH ? R.cars.map(c => c.zd.map(v => Math.round(v * 99))) : undefined,
      c: R.cars.map(c => [
        r2(c.x), r2(c.z), r3(c.h), r2(c.vF), r2(c.vL), r3(c.turretYaw), r2(c.armor),
        (c.alive ? FL.alive : 0) | (c.finished ? FL.finished : 0) | (c.turboOn ? FL.turbo : 0) | (c.drifting ? FL.drifting : 0) | (c.oil > 0 ? FL.oil : 0) | (c.air ? FL.air : 0),
        r2(c.steerSm), r2(c.nitro), c.rockets, c.rear ? REAR_CODE[c.rear] : 0, c.rearN, r2(c.heat), r2(c.overheat), Math.round(c.progress),
        r2(c.finishTime), c.kills, c.deaths, r2(c.respawnT), r2(c.smokeT), r2(c.invuln), r3(c.turretPitch), r2(Math.max(0, c.oil)), r2(c.oilSpin), r2(c.y || 0), r2(c.vy || 0), Math.ceil(c.shield || 0), r2(Math.max(0, c.shieldT || 0)), c.sui || 0, r2(Math.max(0, c.stunT)), r2(Math.max(0, c.burnT)), r2(Math.max(0, c.blindT)), c.teth ? c.teth.b.id + 1 : 0, r2(c.beamL), c.assists, Math.floor(c.dmgOut), score(c), (c.out ? 1 : 0) | (c.res ? 2 : 0)
      ]),
      r: R.rockets.map(r => [r.id, r2(r.x), r2(r.z), r3(r.h), r2(r.y), r.mini ? 1 : 0, r.target ? r.target.id : -1, r.owner.id]),
      q: R.proj.map(q => [q.id, PROJ_CODE[q.type], r2(q.x), r2(q.y), r2(q.z), q.deployed || q.on || q.ground ? 1 : 0, q.owner.id]),
      m: R.mines.map(m => [m.id, r2(m.x), r2(m.z), m.arm <= 0 ? 1 : 0, r2(m.y || 0)]),
      o: R.slicks.map(s => [s.id, r2(s.x), r2(s.z), r2(s.life), r2(s.y || 0)]),
      p: R.pads.map(p => p.active ? 1 : 0).join(''),
      b: R.barrels.map(b => b.alive ? 1 : 0).join(''),
      ev: R.events
    };
    if (HILL && R.zone) { const Z = R.zone; out.zn = [r2(Z.x), r2(Z.z), Z.r, Math.ceil(Z.t), Z.own]; }
    if (SURV) out.sv = [R.wave, R.lives, R.waveT > 0 ? Math.ceil(R.waveT) : 0, R.cars.filter(c => c.side === 1 && c.alive).length];
    if (ELIM) { const l = elimLast(); out.el = [Math.max(0, Math.ceil(R.elimNext - R.raceTime)), l ? l.id : -1]; }
    if (R.rx) { const X = R.rx; out.rx = [X.k, X.a, X.b, Math.ceil(X.t)]; }
    if (BALL) { const B = R.ball; out.bl = [r2(B.x), r2(B.y), r2(B.z), r2(B.vx), r2(B.vy), r2(B.vz)]; out.sc = R.score.slice(); out.ot = R.ot ? 1 : 0; out.gt = R.goalT > 0 ? 1 : 0; }
    R.events = [];
    return out;
  }
  function info() { return R.cars.map(c => ({ id: c.id, name: c.name, color: c.color, human: c.human, pid: c.pid, loadout: c.loadout, maxArmor: c.maxArmor, team: c.team, side: c.side })); }
  function results() {
    return ranking().map((c, i) => ({ id: c.id, name: c.name, color: c.color, loadout: c.loadout, human: c.human, pid: c.pid, rank: i + 1, finished: c.finished, time: r2(c.finishTime), kills: c.kills, deaths: c.deaths, sui: c.sui || 0, assists: c.assists, dmg: Math.round(c.dmgOut), score: score(c), team: c.team, out: c.elimOrder || 0, side: c.side }));
  }
  function releaseHuman(pid) { for (const c of R.cars) if (c.pid === pid) { c.human = false; c.speedMul = D.speed; } }

  return { step, snapshot, info, results, ranking, releaseHuman, cars: R.cars, mode: R.mode, get score() { return R.score.slice(); }, get over() { return R.over; }, get phase() { return R.phase; }, get raceTime() { return R.raceTime; } };
}

// Evening standings: points per match by finishing place (ball: by result, plus goals).
// season: { name: { name, color, pts, games, wins, last } }, updated in place.
const PLACE_PTS = [10, 8, 6, 5, 4, 3];
function seasonAdd(season, rows, mode, score) {
  const win = mode === 'ball' && score ? (score[0] === score[1] ? -1 : score[0] > score[1] ? 0 : 1) : null;
  for (const r of rows) {
    if (mode === 'surv' && r.side !== 0) continue;    // survival: only the team of humans, scored by the wave reached
    const e = season[r.name] || (season[r.name] = { name: r.name, color: r.color, pts: 0, games: 0, wins: 0, human: r.human, last: 0 });
    let p;
    if (mode === 'ball') p = (win < 0 ? 5 : r.team === win ? 8 : 3) + (r.kills || 0);
    else if (mode === 'surv') p = 2 * ((score && score[0]) || 0);
    else p = PLACE_PTS[r.rank - 1] || 1;
    const won = mode === 'ball' ? r.team === win : mode === 'surv' ? false : r.rank === 1;
    e.pts += p; e.games++; if (won) e.wins++; e.last = p; e.color = r.color; e.human = r.human || e.human;
  }
  return season;
}
function seasonRows(season) { return Object.values(season).sort((a, b) => b.pts - a.pts || b.wins - a.wins || a.games - b.games); }
function arenaScore(k, a, dmg, sui) { return k * C.PTS_KILL + a * C.PTS_ASSIST + Math.floor(dmg / C.PTS_DMG) - sui * C.PTS_SUI; }
/* Network snapshots as deltas. The WebSocket is ordered and reliable and the server keeps, per client,
   the last snapshot that client was sent: each message then carries only what changed since that one.
   Cars (three quarters of a snapshot): per car, the slots that changed, as [slot, value, slot, value…]
   (0: nothing changed). Other fields: sent whole when they differ, left out when they are the same.
   ev, ak, iq are per message and always sent; x lists fields that disappeared. */
const SNAP_EACH = { t: 1, tk: 1, ev: 1, ak: 1, iq: 1 };
function snapDelta(prev, cur) {
  const d = { t: 'd', tk: cur.tk, bk: prev.tk }, gone = [];
  for (const k in prev) if (!SNAP_EACH[k] && prev[k] !== undefined && cur[k] === undefined) gone.push(k);
  if (gone.length) d.x = gone;
  for (const k in cur) {
    const v = cur[k]; if (v === undefined || k === 't' || k === 'tk') continue;
    if (SNAP_EACH[k]) { d[k] = v; continue; }
    const p = prev[k];
    if (k === 'c' && p && p.length === v.length) {
      let any = false;
      const cd = v.map((row, i) => {
        const pr = p[i]; if (!pr || pr.length !== row.length) { any = true; return { f: row }; }
        const ch = []; for (let j = 0; j < row.length; j++) if (row[j] !== pr[j]) ch.push(j, row[j]);
        if (ch.length) any = true; return ch.length ? ch : 0;
      });
      if (any) d.cd = cd;
      continue;
    }
    if (p === undefined || JSON.stringify(v) !== JSON.stringify(p)) d[k] = v;
  }
  return d;
}
// rebuild the full snapshot from the previous one and a delta (new arrays: the previous one is left as it was)
function snapApply(prev, d) {
  const m = { t: 's', tk: d.tk };
  for (const k in prev) if (!SNAP_EACH[k]) m[k] = prev[k];
  if (d.x) for (const k of d.x) delete m[k];
  for (const k in d) if (k !== 't' && k !== 'tk' && k !== 'bk' && k !== 'x' && k !== 'cd') m[k] = d[k];
  if (d.cd) m.c = prev.c.map((row, i) => {
    const e = d.cd[i]; if (e === 0) return row;
    if (!Array.isArray(e)) return e.f;
    const r = row.slice(); for (let j = 0; j < e.length; j += 2) r[e[j]] = e[j + 1]; return r;
  });
  if (!m.ev) m.ev = [];
  return m;
}
function r2(v) { return Math.round(v * 100) / 100; }
function r3(v) { return Math.round(v * 1000) / 1000; }

return { snapDelta, snapApply, ATOUTS, ATOUT_FAM, CAR_KIT, CAR_TUNE, refreshCars, trackCurvature, STRIP_LEN, STRIP_HALF, CAR_TRAITS, mapMode, mechK, ZONE_NAMES, ZONE_SHORT, MECH_BUDGET, MECH_PARTS, MECH_BAYS, MECH_PRESETS, ARM_MAX, ARM_K, PART_COST, BAY_COST, mechCost, mechWeight, mechPreset, cleanMech, mechProt, seasonAdd, seasonRows, BALL_GUN, arenaScore, ballTeams, AI_NAMES, C, DIFFS, COLORS, PALETTE, COLOR_NAMES, CARS, GUNS, ROCKETS, ITEMS, MOUNTS, W_NAMES, PROJ_CODE, carStats, carGun, gunArc, grenTheta, grenPitch, ammoStart, ammoMax, cleanLoadout, F, FL, REAR_KEYS, NOCTL, ARENA, TEAM_COLORS, MODES, TIMES, TRACKS, ARENAS, MAP_LIST, MAP_NAMES, cleanMap, cleanMapChoice, pickMap, buildMap, buildTrack, buildCut, buildArena, buildRing, buildStadium, createRace, carPhysics, carContact, mulberry, clamp, wrapA };
});
