'use strict';
// Scopa a 2, 3 o 4 giocatori (a 4 in coppia: 1-3 contro 2-4). Si gioca a 11.
const { newDeck, cname, range } = require('./common');

const PRIM = { 7: 21, 6: 18, 1: 16, 5: 15, 4: 14, 3: 13, 2: 12, 8: 10, 9: 10, 10: 10 };
function capOpts(v, table) {
  const same = table.filter(c => c.v === v);
  if (same.length) return same.map(c => [c]);
  const res = [], n = Math.min(table.length, 16);
  for (let m = 1; m < (1 << n); m++) {
    let s = 0; const set = [];
    for (let i = 0; i < n; i++) if ((m >> i) & 1) { s += table[i].v; set.push(table[i]); if (s > v) break; }
    if (s === v && set.length > 1) res.push(set);
  }
  return res;
}
function prim(a) {
  let t = 0;
  for (let s = 0; s < 4; s++) { const m = Math.max(0, ...a.filter(c => c.s === s).map(c => PRIM[c.v])); if (!m) return 0; t += m; }
  return t;
}

class Scopa {
  constructor(names) {
    this.names = names; this.n = names.length;
    this.nt = this.n === 4 ? 2 : this.n;
    this.match = Array(this.nt).fill(0);
    this.dealer = Math.floor(Math.random() * this.n);
    this.target = 11; this.over = false; this.wait = 0; this.hand = 0;
    this.round();
  }
  team(p) { return this.n === 4 ? p % 2 : p; }
  teamName(t) { return this.n === 4 ? `${this.names[t]} e ${this.names[t + 2]}` : this.names[t]; }
  round() {
    let d; do { d = newDeck(); } while (d.slice(0, 4).filter(c => c.v === 10).length >= 3);
    this.hand++;
    this.table = d.splice(0, 4); this.deck = d;
    this.h = range(this.n).map(() => []);
    this.cap = range(this.nt).map(() => []);
    this.scope = Array(this.nt).fill(0);
    this.last = -1; this.phase = 'play'; this.summary = null;
    this.turn = (this.dealer + 1) % this.n;
    this.dealHands();
    this.msg = { t: `Mano ${this.hand}: inizia ${this.names[this.turn]}.` };
  }
  dealHands() { for (let i = 0; i < 3; i++) for (let k = 0; k < this.n; k++) this.h[(this.turn + k) % this.n].push(this.deck.shift()); }

  act(p, a) {
    if (this.over || this.wait) throw new Error('Un attimo…');
    if (p !== this.turn || this.phase !== 'play') throw new Error('Non è il tuo turno');
    if (a.type !== 'play') throw new Error('Azione non valida');
    const c = this.h[p].find(x => x.id === a.card);
    if (!c) throw new Error('Carta non valida');
    const opts = capOpts(c.v, this.table);
    let opt = null;
    if (opts.length) { const k = a.opt | 0; if (k < 0 || k >= opts.length) throw new Error('Presa non valida'); opt = opts[k]; }
    this.h[p] = this.h[p].filter(x => x.id !== c.id);
    const N = this.names[p], t = this.team(p);
    if (opt) {
      const ids = new Set(opt.map(x => x.id));
      this.table = this.table.filter(x => !ids.has(x.id));
      this.cap[t].push(c, ...opt); this.last = t;
      const lastPlay = !this.deck.length && this.h.every(h => !h.length);
      const scopa = !this.table.length && !lastPlay;
      if (scopa) this.scope[t]++;
      this.msg = { t: `${N} prende con ${cname(c)}${scopa ? ' e fa SCOPA!' : '.'}`, cards: [c], take: opt, b: scopa };
    } else {
      this.table.push(c);
      this.msg = { t: `${N} cala ${cname(c)}.`, cards: [c] };
    }
    this.turn = (p + 1) % this.n;
    if (this.h.every(h => !h.length)) { if (this.deck.length) this.dealHands(); else this.endRound(); }
  }

  endRound() {
    let note = '';
    if (this.table.length && this.last >= 0) {
      note = `Le ${this.table.length} carte rimaste in tavola vanno a ${this.teamName(this.last)}.`;
      this.cap[this.last].push(...this.table); this.table = [];
    }
    const A = this.cap, nt = this.nt, pt = Array(nt).fill(0), rows = [];
    const cmp = (label, vals, f = x => x) => {
      const max = Math.max(...vals), w = vals.filter(v => v === max).length === 1 && max > 0 ? vals.indexOf(max) : -1;
      if (w >= 0) pt[w]++;
      rows.push({ cells: [label, ...vals.map((v, i) => f(v) + (i === w ? ' ✓' : ''))] });
    };
    cmp('Carte', A.map(a => a.length));
    cmp('Denari', A.map(a => a.filter(c => c.s === 0).length));
    cmp('Settebello', A.map(a => (a.some(c => c.s === 0 && c.v === 7) ? 1 : 0)), x => (x ? 'sì' : '–'));
    cmp('Primiera', A.map(prim), x => x || '–');
    for (let t = 0; t < nt; t++) pt[t] += this.scope[t];
    rows.push({ cells: ['Scope', ...this.scope] });
    rows.push({ cells: ['Punti della mano', ...pt], tot: true });
    for (let t = 0; t < nt; t++) this.match[t] += pt[t];
    rows.push({ cells: ['Totale', ...this.match], tot: true });
    const max = Math.max(...this.match);
    const over = max >= this.target && this.match.filter(m => m === max).length === 1;
    const head = ['', ...range(nt).map(t => this.teamName(t))];
    this.turn = -1;
    if (over) {
      const wt = this.match.indexOf(max);
      this.winners = range(this.n).filter(p => this.team(p) === wt);
      this.over = true;
      this.summary = { title: `Vince${this.n === 4 ? 'no' : ''} ${this.teamName(wt)}`, head, rows, note };
      this.msg = { t: 'Partita finita.' };
    } else {
      this.phase = 'roundEnd'; this.wait = 7000;
      this.summary = { title: `Fine della mano ${this.hand}`, head, rows, note };
      this.msg = { t: 'Fine mano.' };
    }
  }
  advance() { this.wait = 0; this.dealer = (this.dealer + 1) % this.n; this.round(); }

  view(seat) {
    const my = this.turn === seat && !this.wait && !this.over && this.phase === 'play';
    return {
      game: 'scopa', n: this.n, phase: this.phase, turn: this.over ? -1 : this.turn, wait: !!this.wait, hand: this.h[seat] || [],
      table: this.table, deck: this.deck.length, handNo: this.hand,
      players: this.names.map((_, p) => ({ cards: this.h[p].length })),
      teams: range(this.nt).map(t => ({ name: this.teamName(t), match: this.match[t], cap: this.cap[t].length, scope: this.scope[t] })),
      myTeam: this.team(seat),
      actions: my ? { type: 'play', cards: Object.fromEntries(this.h[seat].map(c => [c.id, capOpts(c.v, this.table).map(o => o.map(x => x.id))])) } : null,
      msg: this.msg, summary: this.summary, over: this.over, winners: this.winners || null,
    };
  }

  bot(p) {
    const tsum = this.table.reduce((a, c) => a + c.v, 0);
    let best = null, bv = -1e9;
    for (const c of this.h[p]) {
      const opts = capOpts(c.v, this.table);
      if (opts.length) {
        opts.forEach((o, k) => {
          let v = 20;
          for (const x of [c, ...o]) { v += 1; if (x.s === 0) v += 3; if (x.v === 7) v += 5; if (x.v === 6) v += 1; if (x.s === 0 && x.v === 7) v += 40; }
          const rest = this.table.length - o.length, rsum = tsum - o.reduce((a, x) => a + x.v, 0);
          if (rest === 0) v += 60; else if (rsum <= 10) v -= 12;
          if (v > bv) { bv = v; best = { type: 'play', card: c.id, opt: k }; }
        });
      } else {
        let v = 0;
        if (c.v === 7) v -= 10; if (c.s === 0) v -= 4; if (c.s === 0 && c.v === 7) v -= 50;
        if (tsum + c.v <= 10) v -= 15; if (c.v >= 8) v += 2;
        if (v > bv) { bv = v; best = { type: 'play', card: c.id, opt: 0 }; }
      }
    }
    return best;
  }
}
module.exports = Scopa;
