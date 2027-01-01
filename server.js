// Iron Circuit — serveur LAN. Aucune dépendance : lance simplement `node server.js`.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const os = require('os');

const PUB = path.join(__dirname, 'public');
const THREE = require(path.join(PUB, 'three.min.js'));
const Sim = require(path.join(PUB, 'sim.js'));
const MAP_CACHE = {};
function mapFor(mode, id) { id = Sim.cleanMap(mode, id); const k = mode + ':' + id; return MAP_CACHE[k] || (MAP_CACHE[k] = Sim.buildMap(THREE, mode, id)); }
const MODES = Sim.MODES;
const MODE_FR = { race: 'course', arena: 'arène', ring: 'arène ronde', ball: 'balle', hill: 'roi de la colline', surv: 'survie' };
const PORT = parseInt(process.argv[2] || process.env.PORT || '3000', 10);
const MAX_CLIENTS = 16;
// online (Render, or any host that gives a public address): the lobby shows that address instead of the LAN ones
const PUBLIC_URL = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '');
const ONLINE = !!PUBLIC_URL;
// version of the game files: written into the page, and sent on connect, so an old open tab knows to reload
const VER = crypto.createHash('sha1').update(['index.html', 'sim.js'].map(f => { try { return fs.readFileSync(path.join(__dirname, 'public', f)); } catch (e) { return ''; } }).join('|')).digest('hex').slice(0, 10);

/* ---------------- HTTP (fichiers du jeu) ---------------- */
// Online (Render sets RENDER) the game is solo only for now: ping from far away is too high for
// racing together. The page then runs the race in the browser, like the solo build, and the
// multiplayer socket is refused. SOLO_ONLY=1 / SOLO_ONLY=0 forces it either way.
const SOLO_ONLY = process.env.SOLO_ONLY ? process.env.SOLO_ONLY === '1' : !!process.env.RENDER;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg' };
const server = http.createServer((req, res) => {
  noteAddr(req.socket);
  let url;
  try { url = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400); return res.end(); }
  if (url === '/') url = '/index.html';
  const file = path.normalize(path.join(PUB, url));
  if (!file.startsWith(PUB + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Introuvable'); }
    const type = MIME[path.extname(file)] || 'application/octet-stream';
    // (the music streams from audio elements, which ask for byte ranges to seek and loop)
    const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (rg && (rg[1] || rg[2])) {
      const n = data.length, a = rg[1] ? +rg[1] : Math.max(0, n - +rg[2]), b = rg[1] && rg[2] ? Math.min(n - 1, +rg[2]) : n - 1;
      if (a >= n || a > b) { res.writeHead(416, { 'Content-Range': 'bytes */' + n }); return res.end(); }
      res.writeHead(206, { 'Content-Type': type, 'Content-Range': 'bytes ' + a + '-' + b + '/' + n, 'Accept-Ranges': 'bytes', 'Content-Length': b - a + 1, 'Cache-Control': 'max-age=3600' });
      return res.end(data.subarray(a, b + 1));
    }
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': path.extname(file) === '.mp3' ? 'max-age=3600' : 'no-cache', 'Accept-Ranges': 'bytes' });
    if (url === '/index.html') {
      data = data.toString().replace("'__IC_VER__'", "'" + VER + "'");
      if (SOLO_ONLY) data = data.replace('<script src="sim.js"></script>', '<script>window.IRON_SOLO = true;</script>\n<script src="sim.js"></script>');
    }
    res.end(data);
  });
});

/* ---------------- WebSocket minimal ---------------- */
const clients = new Set();
let nextPid = 1;
function frame(data, op = 1, rsv1 = false) {
  const len = data.length;
  let h;
  if (len < 126) { h = Buffer.alloc(2); h[1] = len; }
  else if (len < 65536) { h = Buffer.alloc(4); h[1] = 126; h.writeUInt16BE(len, 2); }
  else { h = Buffer.alloc(10); h[1] = 127; h.writeBigUInt64BE(BigInt(len), 2); }
  h[0] = 0x80 | (rsv1 ? 0x40 : 0) | op;
  return Buffer.concat([h, data]);
}
function sendRaw(cl, buf) { if (!cl.open) return; try { cl.socket.write(buf); } catch (e) { drop(cl); } }
/* Compression (permessage-deflate, which every browser speaks): one deflate stream per client that keeps
   its window from one message to the next, so the parts a snapshot shares with the previous ones (the same
   keys, nearly the same numbers) cost a few bits. Messages go through it one at a time, in order. */
function sendText(cl, str) {
  if (!cl.open) return;
  if (!cl.z) { sendRaw(cl, frame(Buffer.from(str))); return; }
  cl.zq.push(str); if (cl.zq.length === 1) pump(cl);
}
function pump(cl) {
  if (!cl.open || !cl.zq.length) return;
  const chunks = [], on = c => chunks.push(c);
  cl.z.on('data', on); cl.z.write(cl.zq[0]);
  cl.z.flush(zlib.constants.Z_SYNC_FLUSH, () => {
    cl.z.off('data', on); cl.zq.shift();
    let out = Buffer.concat(chunks);
    if (out.length >= 4 && out.readUInt32BE(out.length - 4) === 0xffff) out = out.subarray(0, out.length - 4);
    sendRaw(cl, frame(out, 1, true)); pump(cl);
  });
}
// a new race (or joining one) starts the snapshots over: the next one goes whole
function send(cl, obj) { if (obj.t === 'start') cl.base = null; sendText(cl, JSON.stringify(obj)); }
function broadcast(obj) { const str = JSON.stringify(obj); for (const cl of clients) if (cl.joined) sendText(cl, str); }

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key || String(req.headers.upgrade).toLowerCase() !== 'websocket') { socket.destroy(); return; }
  if (SOLO_ONLY) { socket.destroy(); return; }
  if (clients.size >= MAX_CLIENTS) { socket.end('HTTP/1.1 503 Service Unavailable\r\n\r\n'); return; }
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  // compression if the browser offers it (NO_DEFLATE=1 turns it off); the browser compresses its own small
  // messages one by one (client_no_context_takeover), so reading them needs no state
  const pmd = !process.env.NO_DEFLATE && /permessage-deflate/i.test(String(req.headers['sec-websocket-extensions'] || ''));
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n' +
    (pmd ? 'Sec-WebSocket-Extensions: permessage-deflate; client_no_context_takeover\r\n' : '') + '\r\n');
  socket.setNoDelay(true);
  const cl = { socket, id: nextPid++, open: true, joined: false, name: '', color: 0, buf: Buffer.alloc(0), input: {}, queue: [], ack: 0, rk: 0, re: 0, wantRocket: false, wantRear: false, spec: false, lateEv: [], vote: 'race', ready: false, team: -1, ip: String(req.socket.remoteAddress || '') };
  if (pmd) { cl.pmd = true; cl.zq = []; cl.z = zlib.createDeflateRaw({ level: 6 }); cl.z.on('error', () => drop(cl)); }
  clients.add(cl);
  send(cl, { t: 'ver', v: VER, online: ONLINE });
  cl.seen = Date.now();
  socket.on('data', d => { cl.seen = Date.now(); cl.buf = Buffer.concat([cl.buf, d]); parseFrames(cl); });
  socket.on('close', () => drop(cl));
  socket.on('error', () => drop(cl));
});
function parseFrames(cl) {
  let b = cl.buf;
  while (b.length >= 2) {
    const op = b[0] & 0x0f, masked = b[1] & 0x80;
    let len = b[1] & 0x7f, off = 2;
    if (len === 126) { if (b.length < 4) break; len = b.readUInt16BE(2); off = 4; }
    else if (len === 127) { if (b.length < 10) break; len = Number(b.readBigUInt64BE(2)); off = 10; }
    const ml = masked ? 4 : 0;
    if (len > 65536) { cl.socket.destroy(); return; }
    if (b.length < off + ml + len) break;
    let payload = Buffer.from(b.subarray(off + ml, off + ml + len));
    if (masked) { const m = b.subarray(off, off + 4); for (let i = 0; i < payload.length; i++) payload[i] ^= m[i & 3]; }
    if ((b[0] & 0x40) && cl.pmd) { try { payload = zlib.inflateRawSync(Buffer.concat([payload, Buffer.from([0, 0, 0xff, 0xff])]), { maxOutputLength: 65536, finishFlush: zlib.constants.Z_SYNC_FLUSH }); } catch (e) { cl.socket.destroy(); return; } }
    b = b.subarray(off + ml + len);
    if (op === 1) onMessage(cl, payload.toString('utf8'));
    else if (op === 8) { sendRaw(cl, frame(Buffer.alloc(0), 8)); drop(cl); return; }
    else if (op === 9) sendRaw(cl, frame(payload, 10));
  }
  cl.buf = b;
}
// Heartbeat: a ping every 5 s (browsers answer it on their own). A player whose connection died without
// closing (crash, Wi-Fi lost, a host's proxy that keeps the socket open) is dropped after 20 s of silence,
// instead of staying in the lobby as a ghost that never gets ready.
setInterval(() => {
  const now = Date.now();
  for (const cl of [...clients]) {
    if (now - cl.seen > 20000) { console.log('  (connexion muette : ' + (cl.name || 'inconnu') + ')'); drop(cl); }
    else sendRaw(cl, frame(Buffer.alloc(0), 9));
  }
}, 5000);
function drop(cl) {
  if (!cl.open) return;
  cl.open = false;
  clients.delete(cl);
  try { cl.socket.destroy(); } catch (e) {}
  if (cl.z) { try { cl.z.close(); } catch (e) {} cl.z = null; cl.zq = []; }
  if (cl.joined) {
    console.log('  - ' + cl.name + ' a quitté la partie');
    if (race) race.releaseHuman(cl.id);
    checkReady();
    broadcastLobby();
  }
}

/* ---------------- Salon & course ---------------- */
// mode: decided by the host, or by a vote of everyone in the lobby (ties go to the host's vote)
let raceMap = 'ardoise';
let decide = 'host', hostMode = 'race', aiFill = true, matchTime = 180, paused = false, elim = false, events = false, autoAim = true;   // autoAim: may players use the automatic aim
const hostMaps = {};
function currentMap(m) { return Sim.cleanMapChoice(m, hostMaps[m]); }   // (may be 'random')
// lobby steps: 1 mode, 2 map and settings, 3 garage (everyone picks a car; the race starts when every driver is ready)
let phase = 'lobby', step = 'mode', diff = 'detenu', race = null, results = null, finishDeadline = null, tick = 0, ending = false;
const STEPS = ['mode', 'map', 'garage'], START_DELAY = 3000;
let startAt = null;
let season = {};                          // evening standings, kept while the server runs                       // Date.now() at which the countdown ends, once every driver is ready
const bans = new Map();                   // ip -> time until which a kicked player cannot come back
// (a player away in solo on his own PC neither drives nor holds up the start)
const racersOf = () => players().filter(p => !p.spec && !p.away).slice(0, Sim.C.MAX_CARS);
function checkReady() {
  const r = racersOf();
  const all = phase === 'lobby' && step === 'garage' && r.length > 0 && r.every(p => p.ready);
  if (all && startAt === null) { startAt = Date.now() + START_DELAY; console.log('  = Tout le monde est prêt : départ dans 3 s'); }
  else if (!all) startAt = null;
}
let lockedMode = null;                    // the vote is settled when the host leaves the mode step
function setStep(s) {
  if (s !== 'mode' && step === 'mode') lockedMode = currentMode();
  if (s === 'mode') lockedMode = null;
  step = s;
  if (s !== 'garage') for (const p of players()) p.ready = false;
  checkReady();
}
const players = () => [...clients].filter(c => c.joined).sort((a, b) => a.id - b.id);
const host = () => players().find(p => !p.away) || players()[0] || null;   // the host's role passes on while he plays solo

function currentMode() {
  if (lockedMode && step !== 'mode') return lockedMode;
  if (decide === 'host') return hostMode;
  const n = {}; for (const m of MODES) n[m] = 0;
  for (const p of players()) if (!p.away) n[p.vote]++;
  const top = Math.max(...Object.values(n)), best = MODES.filter(m => n[m] === top);
  if (best.length === 1) return best[0];
  const h = host(); return h && best.includes(h.vote) ? h.vote : best[0];
}
function lobbyState() {
  const h = host();
  return { t: 'lobby', phase, step, cd: startAt === null ? null : Math.max(0, startAt - Date.now()), diff, addrs: ONLINE ? [PUBLIC_URL] : lanAddresses().map(ip => 'http://' + ip + ':' + PORT), host: h ? h.id : null, players: players().map(p => ({ id: p.id, name: p.name, color: p.loadout.color, loadout: p.loadout, spec: p.spec, away: !!p.away, vote: p.vote, ready: p.ready, team: p.team })), results,
    mode: currentMode(), decide, ai: aiFill ? 'fill' : 'none', time: matchTime, map: currentMap(currentMode()), elim, events, aa: autoAim };
}
function broadcastLobby() { broadcast(lobbyState()); }

function cleanName(s) {
  s = String(s || '').replace(/[^\p{L}\p{N} _\-'.]/gu, '').trim().toUpperCase().slice(0, 14);
  return s || 'PILOTE';
}
function onMessage(cl, txt) {
  let m;
  try { m = JSON.parse(txt); } catch (e) { return; }
  if (!m || typeof m.t !== 'string') return;
  if (m.t === 'resync') { cl.base = null; return; }   // the browser lost the thread of the deltas: next one whole
  if (m.t === 'hello') {
    if (cl.joined) return;
    const ban = bans.get(cl.ip);
    if (ban && ban > Date.now()) { send(cl, { t: 'kicked', s: Math.ceil((ban - Date.now()) / 1000) }); setTimeout(() => drop(cl), 200); return; }
    let name = cleanName(m.name);
    const taken = new Set(players().map(p => p.name));
    for (let n = 2; taken.has(name); n++) name = cleanName(m.name).slice(0, 12) + ' ' + n;
    Object.assign(cl, { joined: true, name, loadout: Sim.cleanLoadout(m.loadout) });
    console.log('  + ' + name + ' a rejoint la partie');
    send(cl, { t: 'welcome', id: cl.id, name });
    checkReady();
    broadcastLobby();
    if (phase === 'race' && race) { send(cl, { t: 'start', cars: race.info(), diff, mode: race.rules || race.mode, map: raceMap, spectator: true }); if (paused) send(cl, { t: 'paused', on: true }); }
    return;
  }
  if (!cl.joined) return;
  const isHost = host() === cl;
  if (m.t === 'in') {
    // one message per client physics step (60 Hz); the server consumes one per tick and acknowledges it
    const i = { sq: +m.sq || 0, th: !!m.th, br: !!m.br, dr: !!m.dr, ju: !!m.ju, tu: !!m.tu, fi: !!m.fi, st: Math.max(-1, Math.min(1, +m.st || 0)) };
    if (typeof m.ay === 'number' && isFinite(m.ay)) i.ay = m.ay;
    if (typeof m.ap === 'number' && isFinite(m.ap)) i.ap = m.ap;
    if (typeof m.vt === 'number' && isFinite(m.vt)) i.vt = m.vt;   // tick the player sees the others at (lag compensation)
    if (typeof m.wp === 'string' && m.wp.length < 48) i.wp = m.wp;   // training: the weapons picked with 1, 2, 3
    cl.queue.push(i);
    // the client paces its inputs to keep this queue near its target, so this cap is only a safety net
    if (cl.queue.length > 30) { cl.dropped = (cl.dropped || 0) + cl.queue.length - 20; cl.queue.splice(0, cl.queue.length - 20); }
    if (typeof m.rk === 'number' && m.rk > cl.rk) { cl.rk = m.rk; cl.wantRocket = true; cl.wantLock = Number.isInteger(m.lk) ? m.lk : -1; }
    if (typeof m.re === 'number' && m.re > cl.re) { cl.re = m.re; cl.wantRear = true; }
  } else if (m.t === 'loadout') {
    cl.loadout = Sim.cleanLoadout(m.l); broadcastLobby();
  } else if (m.t === 'ready' && phase === 'lobby' && step === 'garage') {
    cl.ready = !!m.on; checkReady(); broadcastLobby();
  } else if (m.t === 'team' && phase === 'lobby' && [-1, 0, 1].includes(m.v)) {
    // ball teams: anyone picks their own; the host can also move someone else (m.id)
    const who = m.id !== undefined && isHost ? players().find(p => p.id === m.id) : cl;
    if (who && !(who.ready && who !== cl)) { who.team = m.v; broadcastLobby(); }
  } else if (m.t === 'seasonReset' && isHost) {
    season = {}; broadcast({ t: 'season', rows: [] });
  } else if (m.t === 'shuffle' && isHost && phase === 'lobby') {
    // random but balanced: shuffle the drivers, then alternate
    const r = racersOf().sort(() => Math.random() - 0.5);
    r.forEach((p, i) => { p.team = i % 2; });
    broadcastLobby();
  } else if (m.t === 'step' && isHost && phase === 'lobby' && STEPS.includes(m.s)) {
    setStep(m.s); broadcastLobby();
  } else if (m.t === 'kick' && isHost) {
    const v = players().find(p => p.id === m.id);
    if (v && v !== cl) {
      console.log('  x ' + v.name + ' a été exclu par l’hôte');
      // no ban for this PC itself (another tab on the host machine), only for other machines
      if (!/^(127\.|::1$|::ffff:127\.)/.test(v.ip)) bans.set(v.ip, Date.now() + 120000);
      send(v, { t: 'kicked', s: 120 });
      setTimeout(() => drop(v), 200);
      v.joined = false; if (race) race.releaseHuman(v.id);
      checkReady(); broadcastLobby();
    }
  } else if (m.t === 'mode' && phase !== 'race' && MODES.includes(m.m)) {
    cl.vote = m.m;
    if (isHost) hostMode = m.m;
    broadcastLobby();
  } else if (m.t === 'map' && isHost && phase !== 'race') {
    const md = currentMode(); hostMaps[md] = Sim.cleanMapChoice(md, String(m.m || '')); broadcastLobby();
  } else if (m.t === 'time' && isHost && phase !== 'race' && Sim.TIMES.includes(+m.s)) {
    matchTime = +m.s; broadcastLobby();
  } else if (m.t === 'decide' && isHost && phase !== 'race' && (m.d === 'host' || m.d === 'vote')) {
    decide = m.d; broadcastLobby();
  } else if (m.t === 'ropt' && isHost && phase !== 'race') {
    if (m.k === 'elim') elim = !!m.on; else if (m.k === 'events') events = !!m.on;
    broadcastLobby();
  } else if (m.t === 'aa' && isHost && phase !== 'race') {
    autoAim = !!m.on; broadcastLobby();
  } else if (m.t === 'ai' && isHost && phase !== 'race') {
    aiFill = !!m.on; broadcastLobby();
  } else if (m.t === 'diff' && isHost && phase === 'lobby' && Sim.DIFFS[m.d]) {
    diff = m.d; broadcastLobby();
  } else if (m.t === 'start' && isHost && phase === 'lobby' && step === 'garage') {
    startRace();
  } else if (m.t === 'ping') {
    send(cl, { t: 'pong', c: m.c, tps: load.tps, busy: load.busy, q: cl.socket.writableLength, iq: cl.queue.length, qt: cl.qt || 0, st: cl.starved || 0, dr: (cl.dropped || 0) + (cl.late || 0) });
  } else if (m.t === 'away') {
    // solo on his own PC (the server runs nothing for it); back: a race under way is watched until the next one
    cl.away = !!m.on; if (cl.away) cl.ready = false;
    console.log('  ' + (cl.away ? '~ ' + cl.name + ' joue en solo en attendant' : '+ ' + cl.name + ' revient du solo'));
    checkReady(); broadcastLobby();
    if (!cl.away && phase === 'race' && race) { send(cl, { t: 'start', cars: race.info(), diff, mode: race.rules || race.mode, map: raceMap, spectator: true }); if (paused) send(cl, { t: 'paused', on: true }); }
  } else if (m.t === 'spec' && phase !== 'race') {
    cl.spec = !!m.on; if (cl.spec) cl.ready = false; checkReady(); broadcastLobby();
  } else if (m.t === 'hpause' && isHost && phase === 'race') {
    paused = !!m.on; broadcast({ t: 'paused', on: paused });
    console.log(paused ? '  = Partie en pause (hôte)' : '  = Reprise de la partie');
  } else if (m.t === 'stop' && isHost && phase === 'race' && race) {
    console.log('  x Partie arrêtée par l’hôte');
    endRace(true);
  }
}

function startRace() {
  const racers = racersOf();
  startAt = null;
  if (!racers.length) { send(host(), { t: 'notice', txt: 'Il faut au moins un pilote pour lancer la course.' }); return; }
  const mode = currentMode();
  raceMap = Sim.pickMap(mode, currentMap(mode), raceMap);
  race = Sim.createRace(mapFor(mode, raceMap), { humans: racers.map(p => ({ id: p.id, name: p.name, loadout: p.loadout, team: p.team })), diff, ai: aiFill ? Sim.C.MAX_CARS : 0, time: matchTime, rules: mode, elim: mode === 'race' && elim, events: mode === 'race' && events });
  for (const p of players()) { p.input = {}; p.queue = []; p.ack = 0; p.nextSq = undefined; p.starving = false; p.starveAt = []; p.wantRocket = p.wantRear = false; }
  race.rules = mode;   // the mode played (a late spectator needs it: race.mode is only the map family's)
  phase = 'race'; finishDeadline = null; results = null; ending = false; paused = false;
  broadcastLobby();
  for (const p of players()) send(p, { t: 'start', cars: race.info(), diff, mode, map: raceMap, spectator: !racers.includes(p) });
  console.log('  > Départ (' + MODE_FR[mode] + ') ! ' + racers.length + ' joueur(s) + ' + (race.cars.length - racers.length) + ' IA, difficulté ' + diff);
}
function endRace(stopped) {
  paused = false;
  results = race.results();
  const md = race.mode, race0score = race.score;
  // straight back to the garage step with the same mode and map: everyone gets ready again for the next one
  phase = 'lobby'; step = 'garage'; race = null;
  for (const p of players()) p.ready = false;
  startAt = null;
  if (!stopped) Sim.seasonAdd(season, results, md, race0score);
  broadcast({ t: 'results', rows: results, mode: md, score: race0score, stopped: !!stopped, season: Sim.seasonRows(season) });
  broadcastLobby();
  console.log('  < ' + (md !== 'race' ? 'Match' : 'Course') + ' terminé' + (md !== 'race' ? '' : 'e') + '. ' + (md === 'ball' ? 'Score : ' + race0score.join(' – ') : 'Vainqueur : ' + results[0].name));
}

// Fixed 60 Hz simulation. Timers are coarse on Windows (~16 ms), so we poll often,
// run as many fixed steps as real time requires, then send one snapshot.
const STEP = 1 / 60;
// a snapshot every SNAP_EVERY steps (30 per second): the clients interpolate between them by tick number,
// and the events of the steps in between wait in the race until the next one
const SNAP_EVERY = Math.max(1, Math.min(4, +process.env.SNAP_EVERY || 2));
let sinceSnap = 0;
let last = process.hrtime.bigint(), acc = 0;
// load figures for the F3 display: simulation steps per second and ms of work per second
const load = { tps: 0, busy: 0, steps: 0, ns: 0n, since: process.hrtime.bigint() };
setInterval(() => {
  const now = process.hrtime.bigint();
  if (now - load.since >= 1000000000n) {
    load.tps = load.steps; load.busy = Math.round(Number(load.ns) / 1e5) / 10;
    load.steps = 0; load.ns = 0n; load.since = now;
  }
  const t0 = now;
  try { serverTick(now); } finally { load.ns += process.hrtime.bigint() - t0; }
}, 4);
function serverTick(now) {
  acc = Math.min(acc + Number(now - last) / 1e9, 0.25);
  last = now;
  if (phase === 'lobby' && startAt !== null && Date.now() >= startAt) { startRace(); return; }
  if (phase !== 'race' || !race || paused) { acc = 0; return; }
  if (acc < STEP) return;
  const list = players();
  while (acc >= STEP && race) {
    acc -= STEP;
    const inputs = {};
    for (const p of list) {
      const car = race.cars.find(c => c.pid === p.id && c.human);
      if (!car) continue;
      // fixed input slots: one per tick. An input that arrives after its slot is dropped (its slot was
      // filled by repeating the previous one), so a stall never leaves a lasting backlog of delay.
      if (p.nextSq === undefined && p.queue.length) p.nextSq = p.queue[0].sq;
      while (p.queue.length && p.queue[0].sq < p.nextSq) { p.queue.shift(); p.late = (p.late || 0) + 1; }
      if (p.queue.length) { p.input = p.queue.shift(); p.ack = p.input.sq; p.nextSq = p.ack + 1; p.starving = false; }
      else if (p.nextSq !== undefined) {
        p.ack = p.nextSq++; p.starved = (p.starved || 0) + 1;
        if (!p.starving) { p.starving = true; (p.starveAt || (p.starveAt = [])).push(now); }
      }
      inputs[car.id] = Object.assign({}, p.input, { rk: p.wantRocket, lk: p.wantLock, re: p.wantRear });
      p.wantRocket = p.wantRear = false;
    }
    race.step(STEP, inputs); load.steps++; sinceSnap++;
    if (checkEnd()) break;
  }
  if (!race) return;
  if (sinceSnap < SNAP_EVERY) return;
  sinceSnap = 0;
  const snap = race.snapshot();
  snap.ak = {}; snap.iq = {};
  for (const p of list) {
    const car = race.cars.find(c => c.pid === p.id); if (!car) continue;
    snap.ak[car.id] = p.ack;
    // input buffer: aim for a small queue, deeper when this client's inputs arrive irregularly
    // target depth: 2 inputs; one more when this client runs dry very often (irregular network), back down when calm. A rare dry tick only repeats the previous input, which costs nothing when keys are held
    if (p.qt === undefined) { p.qt = 2; p.qtT = now; }
    const sa = p.starveAt || [];
    while (sa.length && now - sa[0] > 6000000000n) sa.shift();
    if (sa.length >= 8 && now - p.qtT > 2000000000n && p.qt < 5) { p.qt++; p.qtT = now; }
    else if (sa.length <= 3 && now - p.qtT > 8000000000n && p.qt > 2) { p.qt--; p.qtT = now; }
    snap.iq[car.id] = p.queue.length - p.qt;
  }
  broadcastSnap(snap);
}
// A client whose connection backs up only gets the newest snapshot (with the events it missed),
// so a slow browser never builds a growing delay.
function broadcastSnap(snap) {
  const ev = snap.ev, shared = new Map();   // clients with the same base share one message
  for (const cl of clients) {
    if (!cl.joined || !cl.open) continue;
    if (cl.socket.writableLength > 8192 || (cl.zq && cl.zq.length > 2)) {
      for (const e of ev) cl.lateEv.push(e);
      if (cl.lateEv.length > 400) cl.lateEv.splice(0, cl.lateEv.length - 400);
      continue;
    }
    // only what changed since the snapshot this client got last (the whole thing for the first one)
    let str;
    if (!cl.lateEv.length && shared.has(cl.base || null)) str = shared.get(cl.base || null);
    else {
      const d = cl.base ? Sim.snapDelta(cl.base, snap) : Object.assign({}, snap);
      d.ev = cl.lateEv.length ? cl.lateEv.concat(ev) : ev;
      str = JSON.stringify(d);
      if (!cl.lateEv.length) shared.set(cl.base || null, str);
      cl.lateEv = [];
    }
    sendText(cl, str);
    cl.base = snap;
  }
}

function checkEnd() {
  // fin de course : tous les humains arrivés, ou délai après le premier arrivé
  const humans = race.cars.filter(c => c.human);
  if (!humans.length) { endRace(); return true; }
  if (ending) return false;
  if (race.mode !== 'race') {
    if (race.over) { ending = true; setTimeout(() => { if (race && phase === 'race') endRace(); }, 2500); }
    return false;
  }
  if (humans.every(c => c.finished)) {
    ending = true; setTimeout(() => { if (race && phase === 'race') endRace(); }, 1500);
    return false;
  }
  if (finishDeadline === null && humans.some(c => c.finished && !c.out)) {
    finishDeadline = race.raceTime + Sim.C.FINISH_GRACE;
    broadcast({ t: 'deadline', s: Sim.C.FINISH_GRACE });
  }
  if (finishDeadline !== null && race.raceTime > finishDeadline) { endRace(); return true; }
  return false;
}

/* ---------------- Démarrage ---------------- */
// adresses par lesquelles les joueurs nous ont joints (secours quand le système refuse de lister les cartes réseau)
const seenAddrs = new Set();
function noteAddr(sock) {
  const a = sock && sock.localAddress ? String(sock.localAddress).replace(/^::ffff:/, '') : '';
  if (/^\d+\.\d+\.\d+\.\d+$/.test(a) && !a.startsWith('127.')) seenAddrs.add(a);
}
function lanAddresses() {
  const out = [];
  try {
    for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) {
      if ((a.family === 'IPv4' || a.family === 4) && !a.internal) out.push(a.address);
    }
  } catch (e) { /* Android (Termux) : le système interdit de lister les cartes réseau */ }
  for (const a of seenAddrs) if (!out.includes(a)) out.push(a);
  return out;
}
server.on('error', e => {
  if (e.code === 'EADDRINUSE') console.error('\n  Le port ' + PORT + ' est déjà utilisé. Ferme l’autre serveur ou lance : node server.js 3001\n');
  else console.error(e);
  process.exit(1);
});
server.listen(PORT, '0.0.0.0', () => {
  if (ONLINE) { console.log('\n  IRON CIRCUIT — serveur en ligne prêt (version ' + VER + ') : ' + PUBLIC_URL + '\n'); return; }
  console.log('\n  IRON CIRCUIT — serveur LAN prêt\n');
  console.log('  Sur ce PC        : http://localhost:' + PORT);
  const ips = lanAddresses();
  if (ips.length) for (const ip of ips) console.log('  Pour les autres  : http://' + ip + ':' + PORT);
  else console.log('  Pour les autres  : http://ADRESSE-IP-DE-CET-APPAREIL:' + PORT + '\n                     (sur un téléphone : Paramètres, Wi-Fi, ton réseau, « Adresse IP »)');
  console.log('\n  Laisse cette fenêtre ouverte pendant la partie. Ctrl+C pour arrêter.\n');
});
