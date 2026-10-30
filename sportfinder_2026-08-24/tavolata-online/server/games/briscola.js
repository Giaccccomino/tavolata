'use strict';
// Briscola a 2, 3 (mazzo da 39), 4 (a coppie 1-3 contro 2-4) e 5 (briscola chiamata)
const { newDeck, cname, SUITS, NM, range } = require('./common');

const STR = { 1: 10, 3: 9, 10: 8, 9: 7, 8: 6, 7: 5, 6: 4, 5: 3, 4: 2, 2: 1 };
const PTS = { 1: 11, 3: 10, 10: 4, 9: 3, 8: 2 };
const pts = c => PTS[c.v] || 0;
const RANKS = [1, 3, 10, 9, 8, 7, 6, 5, 4, 2];
const MAX_BID = 68; // "2 a 120"
const bidLabel = i => (i < 10 ? NM(RANKS[i]) : `2 a ${61 + (i - 9)}`);
const bidTarget = i => (i < 10 ? 61 : 61 + (i - 9));
const bidRank = i => (i < 10 ? RANKS[i] : 2);
// true se la carta c batte la carta attualmente vincente cur
const beats = (cur, c, bs) => (c.s === cur.s ? STR[c.v] > STR[cur.v] : c.s === bs);

class Briscola {
  constructor(names) {
    this.names = names;
    this.n = names.length;
    this.dealer = Math.floor(Math.random() * this.n);
    this.over = false;
    this.wait = 0;
    this.deal();
  }
  get chiamata() { return this.n === 5; }

  deal() {
    const n = this.n;
    let d = newDeck();
    if (n === 3) d = d.filter(c => !(c.v === 2 && c.s === 0)); // a 3 si toglie un 2
    this.h = range(n).map(() => []);
    this.pts = Array(n).fill(0);
    this.trick = []; this.taken = 0;
    this.leader = (this.dealer + 1) % n;
    this.turn = this.leader;
    if (this.chiamata) {
      for (let i = 0; i < 8; i++) for (let k = 0; k < n; k++) this.h[(this.leader + k) % n].push(d.shift());
      this.deck = [];
      this.phase = 'auction';
      this.best = -1; this.bestSeat = -1;
      this.passed = Array(n).fill(false);
      this.caller = -1; this.partner = -1; this.revealed = false; this.called = null; this.bs = null;
      this.msg = { t: `Asta: inizia ${this.names[this.turn]}.` };
    } else {
      for (let i = 0; i < 3; i++) for (let k = 0; k < n; k++) this.h[(this.leader + k) % n].push(d.shift());
      this.br = d.shift(); d.push(this.br); this.bs = this.br.s;
      this.deck = d;
      this.phase = 'play';
      this.msg = { t: `Briscola: ${SUITS[this.bs]}. Inizia ${this.names[this.turn]}.` };
    }
  }

  auctionOptions() {
    const from = this.best + 1;
    const to = this.best < 9 ? Math.min(MAX_BID, 12) : Math.min(MAX_BID, this.best + 6);
    const o = [];
    for (let i = from; i <= to; i++) o.push({ i, label: bidLabel(i) });
    return o;
  }

  act(p, a) {
    if (this.over || this.wait) throw new Error('Un attimo…');
    if (p !== this.turn) throw new Error('Non è il tuo turno');
    const N = this.names;
    if (this.phase === 'auction') {
      if (a.type === 'pass') { this.passed[p] = true; this.msg = { t: `${N[p]} passa.` }; }
      else if (a.type === 'bid') {
        const i = a.i | 0;
        if (i <= this.best || i > MAX_BID) throw new Error('Chiamata non valida');
        this.best = i; this.bestSeat = p;
        this.msg = { t: `${N[p]} chiama: ${bidLabel(i)}.` };
      } else throw new Error('Azione non valida');
      const active = range(this.n).filter(x => !this.passed[x]);
      if (!active.length) {
        this.msg = { t: 'Passano tutti: si rimescola e si ridistribuisce.' };
        this.dealer = (this.dealer + 1) % this.n; const m = this.msg; this.deal(); this.msg = m; return;
      }
      if (this.best === MAX_BID || (active.length === 1 && active[0] === this.bestSeat)) {
        this.caller = this.bestSeat; this.phase = 'suit'; this.turn = this.caller;
        this.msg = { t: `${N[this.caller]} vince l'asta (${bidLabel(this.best)}) e sceglie il seme.` };
        return;
      }
      let q = p; do { q = (q + 1) % this.n; } while (this.passed[q]);
      this.turn = q;
      return;
    }
    if (this.phase === 'suit') {
      if (a.type !== 'suit') throw new Error('Scegli un seme');
      const s = a.s | 0; if (s < 0 || s > 3) throw new Error('Seme non valido');
      this.bs = s; this.target = bidTarget(this.best);
      this.called = { v: bidRank(this.best), s, id: -1 };
      this.partner = this.h.findIndex(h => h.some(c => c.v === this.called.v && c.s === s));
      this.alone = this.partner === this.caller;
      this.called.id = this.h[this.partner].find(c => c.v === this.called.v && c.s === s).id;
      this.phase = 'play'; this.turn = this.leader;
      this.msg = { t: `${N[this.caller]} chiama ${cname(this.called)}: briscola ${SUITS[s]}, obiettivo ${this.target} punti. Inizia ${N[this.turn]}.` };
      return;
    }
    if (a.type !== 'play') throw new Error('Azione non valida');
    const i = this.h[p].findIndex(c => c.id === a.card);
    if (i < 0) throw new Error('Carta non valida');
    const c = this.h[p].splice(i, 1)[0];
    this.trick.push({ p, c });
    let extra = '';
    if (this.chiamata && !this.revealed && c.id === this.called.id) {
      this.revealed = true;
      extra = this.alone ? ` È la carta chiamata: ${N[p]} gioca da solo!` : ` È la carta chiamata: ${N[p]} è il socio!`;
    }
    this.msg = { t: `${N[p]} gioca ${cname(c)}.${extra}`, cards: [c] };
    if (this.trick.length < this.n) { this.turn = (p + 1) % this.n; return; }
    this.turn = -1; this.wait = 1400;
  }

  trickWinner() { let b = this.trick[0]; for (const x of this.trick.slice(1)) if (beats(b.c, x.c, this.bs)) b = x; return b; }

  advance() {
    this.wait = 0;
    const w = this.trickWinner().p;
    const g = this.trick.reduce((s, x) => s + pts(x.c), 0);
    this.pts[w] += g;
    this.taken += this.trick.length;
    this.trick = [];
    this.msg = { t: `Prende ${this.names[w]}${g ? ` (+${g} punti)` : ''}.` };
    if (this.deck.length) for (let k = 0; k < this.n; k++) this.h[(w + k) % this.n].push(this.deck.shift());
    if (this.h.every(h => !h.length)) return this.finish();
    this.turn = w;
  }

  finish() {
    this.over = true; this.turn = -1;
    const n = this.n, N = this.names, P = this.pts;
    let rows, head, title, note = '';
    if (n <= 3) {
      const max = Math.max(...P);
      this.winners = range(n).filter(p => P[p] === max && max > 120 / n);
      if (this.winners.length > 1) this.winners = [];
      head = ['Giocatore', 'Punti'];
      rows = range(n).sort((a, b) => P[b] - P[a]).map(p => ({ cells: [N[p], P[p]], win: this.winners.includes(p) }));
      title = this.winners.length ? `Vince ${N[this.winners[0]]}` : 'Pareggio';
    } else if (n === 4) {
      const t = [P[0] + P[2], P[1] + P[3]];
      this.winners = t[0] > 60 ? [0, 2] : t[1] > 60 ? [1, 3] : [];
      head = ['Squadra', 'Punti'];
      rows = [0, 1].map(k => ({ cells: [`${N[k]} e ${N[k + 2]}`, t[k]], win: t[k] > 60 }));
      title = this.winners.length ? `Vincono ${N[this.winners[0]]} e ${N[this.winners[1]]}` : 'Pareggio 60 a 60';
    } else {
      const team = this.alone ? [this.caller] : [this.caller, this.partner];
      const others = range(n).filter(p => !team.includes(p));
      const tp = team.reduce((s, p) => s + P[p], 0);
      const made = tp >= this.target;
      this.winners = made ? team : others;
      head = ['Giocatore', 'Ruolo', 'Punti'];
      rows = range(n).map(p => ({ cells: [N[p], p === this.caller ? (this.alone ? 'Chiama (da solo)' : 'Chiama') : p === this.partner ? 'Socio' : 'Altri', P[p]], win: this.winners.includes(p) }));
      note = `${N[this.caller]} ha chiamato ${cname(this.called)} con obiettivo ${this.target}: la sua squadra ha fatto ${tp} punti.`;
      title = made ? `Ce l'hanno fatta ${team.map(p => N[p]).join(' e ')}` : `Vincono ${others.map(p => N[p]).join(', ')}`;
    }
    this.summary = { title, head, rows, note };
    this.msg = { t: 'Partita finita.' };
  }

  view(seat) {
    const n = this.n, showPts = n < 5 || this.over;
    const me = this.turn === seat && !this.wait && !this.over;
    let actions = null;
    if (me) {
      if (this.phase === 'auction') actions = { type: 'auction', options: this.auctionOptions() };
      else if (this.phase === 'suit') actions = { type: 'suit' };
      else actions = { type: 'play', cards: this.h[seat].map(c => c.id) };
    }
    return {
      game: 'briscola', n, phase: this.phase, turn: this.over ? -1 : this.turn, wait: !!this.wait,
      hand: this.h[seat] || [],
      players: this.names.map((_, p) => ({ cards: this.h[p].length, pts: showPts ? this.pts[p] : null })),
      teamPts: n === 4 ? [this.pts[0] + this.pts[2], this.pts[1] + this.pts[3]] : null,
      trick: this.trick, deck: this.deck.length, br: this.deck.length ? this.br : null, bs: this.bs,
      auction: this.chiamata ? { best: this.best, bestLabel: this.best >= 0 ? bidLabel(this.best) : null, bestSeat: this.bestSeat, passed: this.passed } : null,
      called: this.called, target: this.target || null, caller: this.caller,
      revealed: !!this.revealed,
      partner: this.revealed ? this.partner : (seat === this.partner && this.called ? seat : -1),
      actions, msg: this.msg, summary: this.over ? this.summary : null, over: this.over, winners: this.winners || null,
    };
  }

  // ---------- bot ----------
  bot(p) {
    if (this.phase === 'auction') return this.botBid(p);
    if (this.phase === 'suit') return { type: 'suit', s: this.botSuit(p) };
    return { type: 'play', card: this.botPlay(p).id };
  }
  botBid(p) {
    const H = this.h[p].reduce((s, c) => s + pts(c) + (c.v === 1 || c.v === 3 ? 3 : 0), 0);
    const max = H >= 45 ? 9 + Math.floor((H - 45) / 3) : H >= 36 ? 9 : H >= 30 ? 6 : H >= 24 ? 3 : H >= 18 ? 1 : -1;
    const nx = this.best + 1;
    return nx <= Math.min(max, MAX_BID) ? { type: 'bid', i: nx } : { type: 'pass' };
  }
  botSuit(p) {
    const r = bidRank(this.best), h = this.h[p];
    let best = 0, bv = -1e9;
    for (let s = 0; s < 4; s++) {
      let v = h.filter(c => c.s === s).reduce((a, c) => a + pts(c) + 2 + STR[c.v] * 0.3, 0);
      if (h.some(c => c.s === s && c.v === r)) v -= 100; // meglio non chiamarsi da soli
      if (v > bv) { bv = v; best = s; }
    }
    return best;
  }
  allies(p) {
    const n = this.n;
    if (n === 4) return new Set([p, (p + 2) % 4]);
    if (n === 5) {
      if (p === this.caller) return new Set(this.alone || !this.revealed ? [p] : [p, this.partner]);
      if (p === this.partner) return new Set([p, this.caller]);
      if (this.revealed) return new Set(range(n).filter(q => q !== this.caller && q !== this.partner));
    }
    return new Set([p]);
  }
  botPlay(p) {
    const h = this.h[p], bs = this.bs, T = this.trick;
    if (!T.length) {
      const cost = c => pts(c) * 3 + (c.s === bs ? 12 + STR[c.v] : 0) + STR[c.v] * 0.2;
      return h.slice().sort((a, b) => cost(a) - cost(b))[0];
    }
    const al = this.allies(p), best = this.trickWinner();
    const pot = T.reduce((s, x) => s + pts(x.c), 0), last = T.length === this.n - 1;
    const allyWin = al.has(best.p);
    const strongAlly = allyWin && (last || (best.c.s === bs && STR[best.c.v] >= 8) || (best.c.s !== bs && best.c.v === 1));
    let bc = null, bv = -1e9;
    for (const c of h) {
      const win = beats(best.c, c, bs), br = c.s === bs, P = pts(c);
      let v;
      if (allyWin) v = win ? -P - (br ? 6 : 0) - 3 : (strongAlly ? P * 1.2 : -P * 0.5) - (br ? 4 + STR[c.v] * 0.3 : 0);
      else v = win ? pot + P + 1 - (br ? 5 + P * 0.5 + STR[c.v] * 0.3 : 0) - (last ? 0 : P * 0.5) : -P - (br ? 3 + STR[c.v] * 0.2 : 0);
      if (v > bv) { bv = v; bc = c; }
    }
    return bc;
  }
}
module.exports = Briscola;
