'use strict';
// Rubamazzo da 2 a 5 giocatori, ognuno per sé.
const { newDeck, cname, range } = require('./common');

class Rubamazzo {
  constructor(names) {
    this.names = names; this.n = names.length;
    const d = newDeck();
    this.table = d.splice(0, 4); this.deck = d;
    this.h = range(this.n).map(() => []);
    this.pile = range(this.n).map(() => []);
    this.last = -1; this.over = false; this.wait = 0;
    this.turn = Math.floor(Math.random() * this.n);
    this.dealHands();
    this.msg = { t: `Inizia ${this.names[this.turn]}.` };
  }
  dealHands() { for (let i = 0; i < 3 * this.n && this.deck.length; i++) this.h[(this.turn + i) % this.n].push(this.deck.shift()); }
  top(p) { const a = this.pile[p]; return a.length ? a[a.length - 1] : null; }
  opts(p, c) {
    const r = [];
    const t = this.table.find(x => x.v === c.v);
    if (t) r.push({ k: 'take', t: t.id, label: `Prendi ${cname(t)} dalla tavola` });
    for (let k = 1; k < this.n; k++) {
      const q = (p + k) % this.n, top = this.top(q);
      if (top && top.v === c.v) r.push({ k: 'steal', from: q, label: `Ruba il mazzetto di ${this.names[q]} (${this.pile[q].length})` });
    }
    return r;
  }
  act(p, a) {
    if (this.over || this.wait) throw new Error('Un attimo…');
    if (p !== this.turn) throw new Error('Non è il tuo turno');
    if (a.type !== 'play') throw new Error('Azione non valida');
    const c = this.h[p].find(x => x.id === a.card);
    if (!c) throw new Error('Carta non valida');
    const os = this.opts(p, c);
    let o = null;
    if (os.length) { const k = a.opt | 0; if (k < 0 || k >= os.length) throw new Error('Scelta non valida'); o = os[k]; }
    this.h[p] = this.h[p].filter(x => x.id !== c.id);
    const N = this.names[p];
    if (!o) { this.table.push(c); this.msg = { t: `${N} cala ${cname(c)}.`, cards: [c] }; }
    else if (o.k === 'take') {
      const t = this.table.find(x => x.id === o.t);
      this.table = this.table.filter(x => x.id !== o.t);
      this.pile[p].push(t, c); this.last = p;
      this.msg = { t: `${N} prende ${cname(t)}.`, cards: [c], take: [t] };
    } else {
      const q = o.from, n = this.pile[q].length;
      this.pile[p].push(...this.pile[q], c); this.pile[q] = []; this.last = p;
      this.msg = { t: `${N} ruba il mazzetto di ${this.names[q]}! (${n} carte)`, cards: [c], b: true };
    }
    this.nextTurn(p);
  }
  nextTurn(p) {
    for (let k = 1; k <= this.n; k++) { const q = (p + k) % this.n; if (this.h[q].length) { this.turn = q; return; } }
    if (this.deck.length) { this.turn = (p + 1) % this.n; this.dealHands(); return; }
    this.finish();
  }
  finish() {
    let note = '';
    if (this.table.length && this.last >= 0) {
      note = `Le ${this.table.length} carte rimaste in tavola vanno a ${this.names[this.last]}.`;
      this.pile[this.last].push(...this.table); this.table = [];
    }
    const L = this.pile.map(a => a.length), max = Math.max(...L);
    const top = range(this.n).filter(p => L[p] === max);
    this.winners = top.length === 1 ? top : [];
    this.over = true; this.turn = -1;
    this.summary = {
      title: this.winners.length ? `Vince ${this.names[this.winners[0]]}` : 'Pareggio',
      head: ['Giocatore', 'Carte'], note,
      rows: range(this.n).sort((a, b) => L[b] - L[a]).map(p => ({ cells: [this.names[p], L[p]], win: this.winners.includes(p) })),
    };
    this.msg = { t: 'Partita finita.' };
  }
  view(seat) {
    const my = this.turn === seat && !this.over;
    return {
      game: 'rubamazzo', n: this.n, turn: this.turn, wait: false, hand: this.h[seat] || [], table: this.table, deck: this.deck.length,
      players: this.names.map((_, p) => ({ cards: this.h[p].length, pile: this.pile[p].length, top: this.top(p) })),
      actions: my ? { type: 'play', cards: Object.fromEntries(this.h[seat].map(c => [c.id, this.opts(seat, c)])) } : null,
      msg: this.msg, summary: this.over ? this.summary : null, over: this.over, winners: this.winners || null,
    };
  }
  bot(p) {
    const seen = {};
    [...this.table, ...this.pile.flat(), ...this.h[p]].forEach(c => { seen[c.v] = (seen[c.v] || 0) + 1; });
    const mine = this.pile[p].length;
    let best = null, bv = -1e9;
    for (const c of this.h[p]) {
      const unk = 4 - (seen[c.v] || 0), os = this.opts(p, c);
      if (!os.length) { const v = -unk * 2 + (c.v >= 8 ? 0.5 : 0); if (v > bv) { bv = v; best = { type: 'play', card: c.id, opt: 0 }; } }
      os.forEach((o, k) => {
        const gain = o.k === 'steal' ? this.pile[o.from].length : 1;
        const after = mine + gain + 1;
        const v = (o.k === 'steal' ? 40 : 30) + gain * 2 - unk * after * 0.3;
        if (v > bv) { bv = v; best = { type: 'play', card: c.id, opt: k }; }
      });
    }
    return best;
  }
}
module.exports = Rubamazzo;
