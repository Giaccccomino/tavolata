'use strict';
const GAMES = require('./games');

const SPEED = Number(process.env.TAVOLATA_SPEED || 1); // solo per i test (es. 0.01)
const BOT_DELAY = 900;
const AWAY_AFTER = 20000;      // dopo 20 s offline un bot gioca al posto tuo
const LOBBY_DROP = 60000;      // in sala d'attesa il posto si libera dopo 1 min
const EMPTY_ROOM_TTL = 10 * 60000;
const BOT_NAMES = ['Nonna Pina', 'Zio Gino', 'Carmela', 'Totò', 'Rosaria', 'Peppino', 'Ninetta', 'Don Ciccio', 'Assunta', 'Gennarino'];
const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const EMOTES = ['👏', '😂', '😮', '😡', '🍀', '👋'];
const clean = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16);

class Room {
  constructor(mgr, code, game, n, isPublic, hostPid) {
    Object.assign(this, { mgr, code, game, n, isPublic, host: hostPid });
    this.seats = Array(n).fill(null);
    this.status = 'lobby'; this.engine = null; this.timer = null; this.away = {};
    this.tally = Array(n).fill(0); this.games = 0; this.emptySince = null;
  }
  seatOf(pid) { return this.seats.findIndex(x => x && !x.bot && x.pid === pid); }
  humans() { return this.seats.filter(x => x && !x.bot); }
  isBot(p) { const s = this.seats[p]; return !s || s.bot || s.away; }

  addHuman(pid, name, conn) {
    const p = this.seats.findIndex(x => !x);
    if (p < 0) throw new Error('Tavolo al completo');
    this.seats[p] = { pid, name: name || `Giocatore ${p + 1}`, bot: false, conn, connected: true, away: false };
    this.mgr.sessions.set(pid, this.code);
    return p;
  }
  attach(p, conn) {
    const x = this.seats[p];
    x.conn = conn; x.connected = true; x.away = false;
    clearTimeout(this.away[p]);
    this.broadcast();
  }
  detach(conn) {
    const p = this.seats.findIndex(x => x && !x.bot && x.conn === conn);
    if (p < 0) return;
    const x = this.seats[p];
    x.connected = false;
    this.broadcast();
    clearTimeout(this.away[p]);
    this.away[p] = setTimeout(() => {
      if (x.connected || this.seats[p] !== x) return;
      if (this.status === 'lobby') this.removeSeat(p);
      else { x.away = true; this.broadcast(); this.step(); }
    }, this.status === 'lobby' ? LOBBY_DROP : AWAY_AFTER);
  }
  addBot() {
    const p = this.seats.findIndex(x => !x);
    if (p < 0) throw new Error('Nessun posto libero');
    const used = new Set(this.seats.filter(Boolean).map(x => x.name));
    this.seats[p] = { bot: true, name: BOT_NAMES.find(b => !used.has(b)) || `Bot ${p + 1}` };
  }
  removeSeat(p, notify = true) {
    const x = this.seats[p]; if (!x) return;
    this.seats[p] = null;
    if (!x.bot) {
      this.mgr.sessions.delete(x.pid);
      if (notify && x.conn) x.conn.send({ ev: 'left' });
      if (x.pid === this.host && !this.pickHost()) return;
    }
    this.broadcast();
  }
  pickHost() {
    const h = this.humans()[0];
    if (h) { this.host = h.pid; return true; }
    this.mgr.deleteRoom(this.code); return false;
  }
  leave(pid) {
    const p = this.seatOf(pid); if (p < 0) return;
    if (this.status === 'lobby') return this.removeSeat(p, false);
    const x = this.seats[p];
    this.mgr.sessions.delete(pid);
    this.seats[p] = { bot: true, name: x.name };
    if (pid === this.host && !this.pickHost()) return;
    this.broadcast(); this.step();
  }
  start() {
    while (this.seats.some(x => !x)) this.addBot();
    this.engine = new GAMES[this.game].E(this.seats.map(x => x.name));
    this.status = 'playing'; this.tallied = false;
    this.step();
  }
  act(p, a) {
    if (this.status !== 'playing') throw new Error('Partita non in corso');
    const e = this.engine;
    if (e.wait) throw new Error('Un attimo…');
    if (e.turn !== p) throw new Error('Non è il tuo turno');
    e.act(p, a || {});
    this.step();
  }
  step() {
    clearTimeout(this.timer);
    const e = this.engine;
    if (!e || this.status !== 'playing') return this.broadcast();
    if (e.over) {
      this.status = 'ended';
      if (!this.tallied) { this.tallied = true; this.games++; (e.winners || []).forEach(w => this.tally[w]++); this.mgr.played++; }
      return this.broadcast();
    }
    this.broadcast();
    if (e.wait) {
      this.timer = setTimeout(() => { if (this.engine !== e) return; try { e.advance(); } catch (err) { console.error(err); } this.step(); }, e.wait * SPEED);
      return;
    }
    const t = e.turn;
    if (t >= 0 && this.isBot(t)) {
      this.timer = setTimeout(() => {
        if (this.engine !== e || e.turn !== t || e.wait) return;
        try { e.act(t, e.bot(t)); } catch (err) { console.error('bot', this.game, err); }
        this.step();
      }, BOT_DELAY * SPEED);
    }
  }
  stateFor(p) {
    return {
      room: {
        code: this.code, game: this.game, n: this.n, status: this.status, isPublic: this.isPublic,
        hostSeat: this.seats.findIndex(x => x && !x.bot && x.pid === this.host),
        seats: this.seats.map(x => x && { name: x.name, bot: !!x.bot, away: !!x.away, connected: x.bot || x.connected }),
        tally: this.tally, games: this.games,
      },
      me: p,
      view: this.engine ? this.engine.view(p) : null,
    };
  }
  broadcast() {
    this.seats.forEach((x, p) => { if (x && !x.bot && x.connected && x.conn) x.conn.send({ ev: 'state', d: this.stateFor(p) }); });
  }
  emote(p, e) {
    this.seats.forEach(x => { if (x && !x.bot && x.connected && x.conn) x.conn.send({ ev: 'emote', d: { seat: p, e } }); });
  }
  destroy() {
    clearTimeout(this.timer); Object.values(this.away).forEach(clearTimeout);
    this.seats.forEach(x => { if (x && !x.bot) this.mgr.sessions.delete(x.pid); });
  }
}

class RoomManager {
  constructor() {
    this.rooms = new Map(); this.sessions = new Map(); this.played = 0; this.started = Date.now();
    setInterval(() => this.gc(), 60000).unref();
  }
  stats() {
    let online = 0; for (const r of this.rooms.values()) online += r.humans().filter(x => x.connected).length;
    return { rooms: this.rooms.size, online, gamesPlayed: this.played, uptimeMin: Math.round((Date.now() - this.started) / 60000) };
  }
  newCode() { let c; do { c = Array.from({ length: 4 }, () => CODE_CH[Math.floor(Math.random() * CODE_CH.length)]).join(''); } while (this.rooms.has(c)); return c; }
  deleteRoom(code) { const r = this.rooms.get(code); if (!r) return; r.destroy(); this.rooms.delete(code); }
  gc() {
    const now = Date.now();
    for (const r of [...this.rooms.values()]) {
      if (r.humans().some(x => x.connected)) r.emptySince = null;
      else if (!r.emptySince) r.emptySince = now;
      else if (now - r.emptySince > EMPTY_ROOM_TTL) this.deleteRoom(r.code);
    }
  }
  publicList() {
    return [...this.rooms.values()].filter(r => r.isPublic && r.status === 'lobby' && r.seats.some(x => !x))
      .slice(0, 30).map(r => ({ code: r.code, game: r.game, n: r.n, players: r.seats.filter(Boolean).length, host: (r.seats.find(x => x && x.pid === r.host) || {}).name }));
  }
  roomOf(conn) { const code = conn.pid && this.sessions.get(conn.pid); return code ? this.rooms.get(code) : null; }

  onConnection(conn) {
    conn.pid = null; conn.lastEmote = 0; conn.rate = { t: Date.now(), n: 0 };
    conn.on('message', raw => {
      let m; try { m = JSON.parse(raw); } catch (e) { return; }
      const now = Date.now();
      if (now - conn.rate.t > 10000) conn.rate = { t: now, n: 0 };
      if (++conn.rate.n > 120) return conn.close(1008); // anti-flood
      let res;
      try { res = { ok: true, ...(this.handle(conn, m.ev, m.d || {}) || {}) }; }
      catch (err) { res = { ok: false, error: err.message }; }
      if (m.id != null) conn.send({ ack: m.id, d: res });
    });
    conn.on('close', () => { const r = this.roomOf(conn); if (r) r.detach(conn); });
  }

  handle(conn, ev, d) {
    if (ev === 'hello') {
      conn.pid = String(d.pid || '').slice(0, 40);
      if (!conn.pid) throw new Error('pid mancante');
      const r = this.roomOf(conn);
      if (r) { const p = r.seatOf(conn.pid); if (p >= 0) { r.attach(p, conn); return { inRoom: r.code }; } }
      this.sessions.delete(conn.pid);
      return { inRoom: null };
    }
    if (!conn.pid) throw new Error('Connessione non pronta');
    if (ev === 'list') return { rooms: this.publicList(), stats: this.stats() };
    if (ev === 'create') {
      const g = GAMES[d.game]; if (!g) throw new Error('Gioco sconosciuto');
      const n = Math.max(g.min, Math.min(g.max, d.n | 0));
      this.leaveCurrent(conn);
      const code = this.newCode();
      const r = new Room(this, code, d.game, n, !!d.isPublic && !d.quick, conn.pid);
      this.rooms.set(code, r);
      r.addHuman(conn.pid, clean(d.name), conn);
      if (d.quick) r.start(); else r.broadcast();
      return { code };
    }
    if (ev === 'join') {
      const code = String(d.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      const r = this.rooms.get(code); if (!r) throw new Error('Tavolo non trovato');
      const p = r.seatOf(conn.pid);
      if (p >= 0) { r.attach(p, conn); return { code }; }
      if (r.status !== 'lobby') throw new Error('La partita è già iniziata');
      if (!r.seats.some(x => !x)) throw new Error('Tavolo al completo');
      this.leaveCurrent(conn);
      r.addHuman(conn.pid, clean(d.name), conn);
      r.broadcast();
      return { code };
    }
    const r = this.roomOf(conn); if (!r) throw new Error('Non sei a nessun tavolo');
    const p = r.seatOf(conn.pid);
    const host = r.host === conn.pid;
    switch (ev) {
      case 'leave': r.leave(conn.pid); return {};
      case 'addBot': if (!host || r.status !== 'lobby') throw new Error('Solo chi ha creato il tavolo'); r.addBot(); r.broadcast(); return {};
      case 'kick': {
        if (!host || r.status !== 'lobby') throw new Error('Solo chi ha creato il tavolo');
        const k = d.seat | 0; if (k === p) throw new Error('Non puoi toglierti da solo');
        r.removeSeat(k); return {};
      }
      case 'start': if (!host) throw new Error('Solo chi ha creato il tavolo può iniziare'); if (r.status !== 'lobby') throw new Error('Già iniziata'); r.start(); return {};
      case 'rematch': if (r.status !== 'ended') throw new Error('La partita non è finita'); r.start(); return {};
      case 'act': r.act(p, d.a); return {};
      case 'emote': {
        const now = Date.now(); if (now - conn.lastEmote < 1200 || !EMOTES.includes(d.e)) return {};
        conn.lastEmote = now; r.emote(p, d.e); return {};
      }
      default: throw new Error('Comando sconosciuto');
    }
  }
  leaveCurrent(conn) { const r = this.roomOf(conn); if (r) r.leave(conn.pid); }
}
module.exports = { RoomManager };
